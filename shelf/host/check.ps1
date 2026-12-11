<#
  Does Shelf work, and is it the build that knows how to ask Windows for a frame?

  Answers four questions, in the order they can go wrong: is the panel installed, is this the
  new build, will the Adobe app load an unsigned panel, and can Windows actually produce a
  frame for your own clips. Changes nothing.
#>
param([string]$Folder='')

$ErrorActionPreference = 'Continue'
function Say($mark,$text){ Write-Host ("  [{0}] {1}" -f $mark,$text) }
$bad = @()

Write-Host ''
Write-Host 'Shelf check'
Write-Host '-----------'

# 1 - installed?
$Ext = Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.itayleor.shelf'
Write-Host ''
Write-Host 'The panel'
if(Test-Path -LiteralPath (Join-Path $Ext 'index.html')){
  Say 'ok' "installed at $Ext"
} else {
  Say '--' "not installed - no index.html under $Ext"
  $bad += 'The panel is not installed. Run Install Shelf.bat.'
}

# 2 - the build that asks Windows
$ps1 = Join-Path $Ext 'host\thumbs.ps1'
$idx = Join-Path $Ext 'index.html'
$new = $false
if(Test-Path -LiteralPath $ps1){
  if((Test-Path -LiteralPath $idx) -and (Select-String -LiteralPath $idx -Pattern 'shellRun' -Quiet)){
    $new = $true
    Say 'ok' 'this is the build that asks Windows for the frames Chromium cannot decode'
  } else {
    Say '--' 'thumbs.ps1 is there but index.html is an older build'
    $bad += 'The update only half landed. Run Install Shelf.bat again.'
  }
} else {
  Say '--' 'host\thumbs.ps1 is missing - this is the older build'
  $bad += 'This is the old build. Run Install Shelf.bat again, then restart the Adobe app.'
}

# 3 - unsigned panels allowed
Write-Host ''
Write-Host 'The Adobe side'
$on = @()
foreach($n in 9..12){
  $k = "HKCU:\Software\Adobe\CSXS.$n"
  $v = (Get-ItemProperty -Path $k -Name PlayerDebugMode -ErrorAction SilentlyContinue).PlayerDebugMode
  if($v -eq '1'){ $on += "CSXS.$n" }
}
if($on.Count){ Say 'ok' ("unsigned panels allowed for " + ($on -join ', ')) }
else {
  Say '--' 'PlayerDebugMode is not set - the Adobe app will not show the panel'
  $bad += 'Run Install Shelf.bat and let it finish step 3.'
}

# 4 - the cache
Write-Host ''
Write-Host 'Saved previews'
$cache = Join-Path $env:APPDATA 'Shelf\thumbs'
if(Test-Path -LiteralPath $cache){
  $jpg = @(Get-ChildItem -LiteralPath $cache -Filter *.jpg -ErrorAction SilentlyContinue)
  if($jpg.Count){
    $mb = [math]::Round((($jpg | Measure-Object Length -Sum).Sum / 1MB),1)
    $last = ($jpg | Sort-Object LastWriteTime -Descending)[0].LastWriteTime
    Say 'ok' "$($jpg.Count) frames saved, $mb MB, newest $last"
  } else { Say '--' "the folder is there but empty - open the panel and let the bar at the bottom finish" }
} else {
  Say '--' 'nothing saved yet - open the panel once and let the bar at the bottom finish'
}

# 4a - ffmpeg: what actually draws the frames, and what the sorter decodes with
Write-Host ''
Write-Host 'ffmpeg'
$ff = ''
$cmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
if($cmd){ $ff = $cmd.Source }
if(-not $ff){
  $look = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\TakeReview\resources\engine\_internal\imageio_ffmpeg\binaries'),
    (Join-Path $env:LOCALAPPDATA 'Programs\TakeReview\resources\engine\imageio_ffmpeg\binaries'),
    (Join-Path $env:LOCALAPPDATA 'imageio_ffmpeg\binaries')
  )
  foreach($d in $look){
    if(Test-Path -LiteralPath $d){
      $hit = @(Get-ChildItem -LiteralPath $d -Filter 'ffmpeg*.exe' -ErrorAction SilentlyContinue)
      if($hit.Count){ $ff = $hit[0].FullName; break }
    }
  }
}
if(-not $ff){
  foreach($p in @((Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\ffmpeg.exe'),
                  'C:\ffmpeg\bin\ffmpeg.exe',
                  (Join-Path $env:ProgramFiles 'ffmpeg\bin\ffmpeg.exe'))){
    if($p -and (Test-Path -LiteralPath $p)){ $ff = $p; break }
  }
}
if($ff){
  $v = (& $ff -version 2>$null | Select-Object -First 1)
  Say 'ok' "found at $ff"
  if($v){ Say 'ok' $v }
} else {
  Say '--' 'not found'
  $bad += 'No ffmpeg. It is what draws a preview for HEVC, ProRes and MXF, and what the sorter decodes with. TakeReview ships one - installing TakeReview is enough, and Shelf finds it by itself.'
}

# 4b - the sorter: Python, its two packages, and the model
Write-Host ''
Write-Host 'The sorter (grouping by what is in the clips)'
$sortPy = Join-Path $Ext 'sorter\sort.py'
if(-not (Test-Path -LiteralPath $sortPy)){
  Say '--' 'not part of the installed Shelf'
  $bad += 'The installed Shelf is older than the sorter. Run Install Shelf.bat again.'
} else {
  Say 'ok' 'sort.py is installed'
  $py = ''
  if(Get-Command py -ErrorAction SilentlyContinue){ $py = 'py' }
  elseif(Get-Command python -ErrorAction SilentlyContinue){ $py = 'python' }
  if(-not $py){
    Say '--' 'no Python on this computer'
    $bad += 'The sorter needs Python. Install it from python.org, tick "Add python.exe to PATH" on the first screen, then run Install sorter.bat.'
  } else {
    $ver = & $py -c "import sys;print(sys.version.split()[0])" 2>$null
    Say 'ok' "Python $ver ($py)"
    $miss = @()
    foreach($m in 'onnxruntime','numpy'){
      & $py -c "import $m" 2>$null
      if($LASTEXITCODE -ne 0){ $miss += $m }
    }
    if($miss.Count){
      Say '--' ("missing: " + ($miss -join ', '))
      $bad += 'The sorter is missing its packages. Run Install sorter.bat.'
    } else { Say 'ok' 'onnxruntime and numpy are installed' }

    $model = Join-Path $env:APPDATA 'Shelf\model\clip-vision.onnx'
    if(Test-Path -LiteralPath $model){
      $mb = [math]::Round(((Get-Item -LiteralPath $model).Length / 1MB),0)
      if($mb -lt 80){
        Say '--' "the model is only $mb MB - it did not finish downloading"
        $bad += 'The sorter model is incomplete. Run Install sorter.bat again.'
      } else { Say 'ok' "the model is here, $mb MB" }
    } else {
      Say '--' 'the model has not been downloaded'
      $bad += 'The sorter model is missing. Run Install sorter.bat.'
    }
  }
}

# 5 - can Windows draw YOUR clips?
Write-Host ''
Write-Host 'Can Windows produce a frame for your clips?'
if(-not $Folder){
  Write-Host '  Drag the folder your b-roll is in onto this window, then press Enter'
  Write-Host '  (or just press Enter to skip this part)'
  $Folder = (Read-Host '  folder').Trim('"').Trim()
}
if($Folder -and (Test-Path -LiteralPath $Folder)){
  Add-Type -AssemblyName System.Drawing
  Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Runtime.InteropServices;
public static class ShelfCheckThumb
{
    [StructLayout(LayoutKind.Sequential)]
    public struct SIZE { public int cx; public int cy; }
    [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"),
     InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellItemImageFactory { void GetImage(SIZE size, int flags, out IntPtr phbm); }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    static extern void SHCreateItemFromParsingName(
        [MarshalAs(UnmanagedType.LPWStr)] string pszPath, IntPtr pbc, ref Guid riid,
        [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory ppv);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr hObject);
    public static Bitmap Get(string path, int size)
    {
        Guid iid = new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b");
        IShellItemImageFactory f;
        SHCreateItemFromParsingName(path, IntPtr.Zero, ref iid, out f);
        IntPtr hbm = IntPtr.Zero;
        SIZE s; s.cx = size; s.cy = size;
        f.GetImage(s, 0x8, out hbm);
        if (hbm == IntPtr.Zero) return null;
        Bitmap b = Image.FromHbitmap(hbm);
        DeleteObject(hbm);
        return b;
    }
}
'@
  $exts = '.mov','.mp4','.m4v','.mxf','.avi','.mkv','.heic'
  $files = @(Get-ChildItem -LiteralPath $Folder -Recurse -File -ErrorAction SilentlyContinue |
             Where-Object { $exts -contains $_.Extension.ToLower() } | Select-Object -First 5)
  if(-not $files.Count){ Say '--' "no clips found under $Folder" }
  else{
    $won = 0
    foreach($f in $files){
      $got = $null
      try{ $got = [ShelfCheckThumb]::Get($f.FullName,320) }catch{ $got = $null }
      if($got -ne $null){ $won++; Say 'ok' ("a frame came back for " + $f.Name + " (" + $got.Width + "x" + $got.Height + ")"); $got.Dispose() }
      else { Say '--' ("no frame for " + $f.Name) }
    }
    if($won -eq 0){
      $bad += 'Windows has no frame for these clips either. Open one of these folders in Explorer: if the files show as plain icons there too, install "HEVC Video Extensions" from the Microsoft Store and run this check again.'
    }
  }
} else {
  Say '--' 'skipped'
}

Write-Host ''
Write-Host '-----------'
if($bad.Count){
  Write-Host 'Not working yet:'
  foreach($b in $bad){ Write-Host ("  * " + $b) }
} else {
  Write-Host 'All good. Open the Adobe app, Window > Extensions > Shelf.'
  Write-Host 'The first pass over a big library takes a few minutes - the bar at the bottom shows it.'
}
Write-Host ''
