"""Optional provider adapters. Credentials come from environment, never project JSON."""
import os, json, urllib.request, subprocess
from pathlib import Path
def elevenlabs(text,voice_id,out):
 key=os.environ['ELEVENLABS_API_KEY']
 req=urllib.request.Request('https://api.elevenlabs.io/v1/text-to-speech/'+voice_id,data=json.dumps({'text':text,'model_id':'eleven_multilingual_v2'}).encode(),headers={'xi-api-key':key,'Content-Type':'application/json','Accept':'audio/mpeg'})
 with urllib.request.urlopen(req,timeout=60) as r:Path(out).write_bytes(r.read())
def voicebox(text,out):
 # Voicebox installations differ; configure an explicit command with {text} and {out} placeholders.
 import shlex
 cmd=os.environ['VOICEBOX_COMMAND']
 subprocess.run([x.replace('{text}',text).replace('{out}',str(out)) for x in shlex.split(cmd)],check=True)
def whisperx(audio,output_dir,language='en'):
 subprocess.run(['whisperx',str(audio),'--language',language,'--output_dir',str(output_dir),'--output_format','json'],check=True)
def extract_whisperx_words(path):
 value=json.loads(Path(path).read_text())
 return [{'text':w['word'],'start':w['start'],'end':w['end']} for segment in value.get('segments',[]) for w in segment.get('words',[]) if 'start' in w and 'end' in w]
