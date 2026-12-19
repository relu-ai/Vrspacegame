import sys,json,base64,subprocess,os,soundfile as sf
from lines import L
from kokoro_onnx import Kokoro
k=Kokoro('kokoro-v1.0.int8.onnx','voices-v1.0.bin')
FX={'ship':'highpass=f=180,lowpass=f=5200,equalizer=f=1500:t=q:w=1:g=3,acompressor=threshold=-20dB:ratio=3,aecho=0.8:0.5:22:0.22',
'radio':'highpass=f=420,lowpass=f=2900,acompressor=threshold=-26dB:ratio=8:makeup=5,acrusher=bits=7:mode=log:aa=1:mix=0.35',
'far':'highpass=f=520,lowpass=f=2300,acompressor=threshold=-28dB:ratio=9:makeup=6,acrusher=bits=6:mode=log:aa=1:mix=0.5,tremolo=f=5.2:d=0.18'}
p='/home/claude/vrspacegame/src/run/voices.json'
old=json.load(open(p)) if os.path.exists(p) else {'text':{},'ogg':{}}
out={}
for n,(v,s,ch,t) in L.items():
    if old['text'].get(n)==t: out[n]=old['ogg'][n]; continue
    a,sr=k.create(t,voice=v,speed=s,lang='en-gb' if v[0]=='b' else 'en-us');sf.write('t.wav',a,sr)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','t.wav','-af',FX[ch]+',loudnorm=I=-17:TP=-2','-ar','24000','-ac','1','-c:a','libopus','-b:a','18k','-application','voip',f'out/{n}.ogg'],check=True)
    out[n]=base64.b64encode(open(f'out/{n}.ogg','rb').read()).decode()
p='/home/claude/vrspacegame/src/run/voices.json'
json.dump({'text':{n:l[3] for n,l in L.items()},'kind':{n:l[2] for n,l in L.items()},'ogg':out},open(p,'w'))
print(len(out),os.path.getsize(p)//1024,'KB')
