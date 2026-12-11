"""Turn the category list into the vectors the sorter compares frames against.

CLIP's text side is English-only and it is never asked for again on his machine, so the
prompts are baked into vectors here, once. Several prompts per category and their mean is
how CLIP is meant to be used: one phrasing is a coin toss, five is a category.
"""
import json, numpy as np, onnxruntime as ort
from tokenizers import Tokenizer

TXT=ort.InferenceSession('text_model_quantized.onnx',providers=['CPUExecutionProvider'])
TOK=Tokenizer.from_file('tokenizer.json')

def embed(prompts):
    ids=[TOK.encode(p).ids[:77] for p in prompts]
    n=max(len(i) for i in ids)
    a=np.zeros((len(ids),n),dtype=np.int64)
    for i,s in enumerate(ids): a[i,:len(s)]=s
    e=TXT.run(None,{'input_ids':a})[0]
    e=e/np.linalg.norm(e,axis=1,keepdims=True)
    v=e.mean(0); return v/np.linalg.norm(v)

CATS=[
 ("body","גוף","Body",["a photo of a person's body","a close up of bare skin","a photo of a bare torso","a body in front of a mirror","a photo of someone's stomach"]),
 ("workout","אימון","Workout",["a photo of a person working out","someone exercising in a gym","a person lifting weights","a person doing push ups","a photo of gym equipment"]),
 ("sea","ים","Sea",["a photo of the sea","ocean waves on a beach","a photo of the coast","swimming in the sea","a view of the ocean"]),
 ("food","אוכל","Food",["a photo of food on a plate","a close up of a meal","someone cooking in a kitchen","a photo of a restaurant dish","a photo of a drink on a table"]),
 ("flight","טיסה","Flight",["a photo of an airplane","inside an airport terminal","the view from an airplane window","a plane taking off","a photo of a suitcase and a passport"]),
 ("city","עיר","City",["a photo of a city street","buildings in a city","a busy street with people","city traffic at night","an aerial view of a city"]),
 ("nature","טבע","Nature",["a photo of a forest","a mountain landscape","a photo of trees and grass","a river in nature","a desert landscape"]),
 ("people","אנשים","People",["a photo of a person talking","a group of people together","a portrait of a person's face","people walking down the street","two people in conversation"]),
 ("hands","ידיים","Hands",["a close up of hands","hands holding an object","hands typing on a keyboard","a close up of fingers"]),
 ("screen","מסך","Screen",["a computer screen","a phone screen in someone's hand","a user interface on a display","someone scrolling on a phone","a laptop on a desk"]),
 ("car","רכב","Car",["a photo of a car","driving on a road","the inside of a car","a car on a highway"]),
 ("indoor","פנים","Indoors",["the inside of a room","a photo of a living room","an office interior","a photo of a bedroom"]),
 ("sky","שמיים","Sky",["a photo of the sky","clouds in the sky","a sunset sky","a photo of the sun"]),
 ("animal","חיות","Animals",["a photo of an animal","a dog","a cat","a bird"]),
 ("night","לילה","Night",["a photo taken at night","neon lights at night","a dark night scene","city lights in the dark"]),
 ("text","טקסט","Text",["a screenshot with text on it","a page of writing","a title card with words","a document"]),
 ("render","AI / רנדר","AI / render",["a 3d rendered scene","a computer generated image","digital art, surreal","an AI generated picture","a cgi animation frame"]),
]
# Distractors: without somewhere plain to land, every clip is forced into a category it
# only half belongs to. These are never shown; they only take the pressure off.
NONE=["a photo","a blurry photo","a dark frame","an out of focus video frame","a plain background","a close up of a surface"]

out={"version":1,"dim":512,
     "none":[round(float(x),5) for x in embed(NONE)],
     "cats":[{"id":i,"he":h,"en":e,"v":[round(float(x),5) for x in embed(p)]} for i,h,e,p in CATS]}
json.dump(out,open('/home/user/Want---app/shelf/sorter/cats.json','w'),ensure_ascii=False)
print("categories:",len(CATS))
