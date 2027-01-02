"""Lossless byte planes for independent HTTP responses."""
import hashlib,pathlib,gzip,sys,json
raw=pathlib.Path(sys.argv[1]).read_bytes()
def digest(b):return hashlib.sha256(b).hexdigest()
assert digest(raw)=='1141d275bceec911156801f27303dc9ff5beb24f4f59144cc069306c59e80782'
out=pathlib.Path('app/engine/hao');out.mkdir(exist_ok=True)
data={'size':len(raw),'sha':digest(raw),'parts':[]}
for i in range(0,len(raw),3200000):
 piece=raw[i:i+3200000]; packed=gzip.compress(piece[::2]+piece[1::2],compresslevel=5,mtime=0)
 name=str(len(data['parts'])).zfill(2)+'.bin'
 (out/name).write_bytes(packed)
 data['parts'].append([name,digest(packed),len(packed)])
(out/'index.json').write_text(json.dumps(data,indent=2))
