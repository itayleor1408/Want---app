<#
  Chromium, inside the panel, cannot decode HEVC - which is what an iPhone records - or
  ProRes, or MXF, or HEIC. It still reads the container, so the panel gets a duration and
  no picture: a blank tile.

  Windows itself can. Explorer shows a frame for those files, and this asks Explorer's own
  thumbnail provider for exactly that frame, through IShellItemImageFactory.

  Reads a list of "<key><tab><path>" lines, writes <Out>\<key>.jpg for each one it could get,
  and prints "ok <key>" or "no <key>" as it goes so the panel can move its progress bar.
#>
param([Parameter(Mandatory=$true)][string]$List,
      [Parameter(Mandatory=$true)][string]$Out,
      [int]$Size=320)

$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Runtime.InteropServices;

public static class ShellThumb
{
    [StructLayout(LayoutKind.Sequential)]
    public struct SIZE { public int cx; public int cy; }

    [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"),
     InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellItemImageFactory
    {
        void GetImage(SIZE size, int flags, out IntPtr phbm);
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    static extern void SHCreateItemFromParsingName(
        [MarshalAs(UnmanagedType.LPWStr)] string pszPath,
        IntPtr pbc,
        ref Guid riid,
        [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory ppv);

    [DllImport("gdi32.dll")]
    static extern bool DeleteObject(IntPtr hObject);

    public static Bitmap Get(string path, int size)
    {
        Guid iid = new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b");
        IShellItemImageFactory f;
        SHCreateItemFromParsingName(path, IntPtr.Zero, ref iid, out f);
        IntPtr hbm = IntPtr.Zero;
        SIZE s; s.cx = size; s.cy = size;
        // THUMBNAILONLY: a real frame or nothing. A generic film-strip icon helps no one.
        f.GetImage(s, 0x8, out hbm);
        if (hbm == IntPtr.Zero) return null;
        Bitmap b = Image.FromHbitmap(hbm);   // copies the bits, so the handle can go now
        DeleteObject(hbm);
        return b;
    }
}
'@

if(!(Test-Path -LiteralPath $Out)){ New-Item -ItemType Directory -Path $Out -Force | Out-Null }

foreach($line in [IO.File]::ReadAllLines($List,[Text.Encoding]::UTF8)){
  if([string]::IsNullOrWhiteSpace($line)){ continue }
  $i = $line.IndexOf("`t")
  if($i -lt 1){ continue }
  $key  = $line.Substring(0,$i)
  $path = $line.Substring($i+1)
  $dest = Join-Path $Out ($key + '.jpg')
  $said = 'no'
  try{
    if(Test-Path -LiteralPath $dest){
      $said = 'ok'
    } elseif(Test-Path -LiteralPath $path){
      $b = [ShellThumb]::Get($path,$Size)
      if($b -ne $null){
        $b.Save($dest,[System.Drawing.Imaging.ImageFormat]::Jpeg)
        $b.Dispose()
        $said = 'ok'
      }
    }
  } catch { $said = 'no' }
  [Console]::Out.WriteLine($said + ' ' + $key)
  [Console]::Out.Flush()
}
