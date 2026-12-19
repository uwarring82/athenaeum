"""Repack the downloaded reader texts into independently extractable gzip members."""
from pathlib import Path
import json,base64,gzip,hashlib,sys,re
root=Path(__file__).resolve().parents[1]/'docs'
source=Path(sys.argv[1])
raw=json.loads((source/'list.json').read_text())
featured=[
(1342,'Pride and Prejudice','Jane Austen'),(11,'Alice’s Adventures in Wonderland','Lewis Carroll'),(1661,'The Adventures of Sherlock Holmes','Arthur Conan Doyle'),
(345,'Dracula','Bram Stoker'),(120,'Treasure Island','Robert Louis Stevenson'),(74,'The Adventures of Tom Sawyer','Mark Twain'),(2701,'Moby-Dick','Herman Melville'),(84,'Frankenstein','Mary Shelley'),(200,'The Project Gutenberg Encyclopedia','Volume I')]
out=[]
def digest(b):return hashlib.sha256(b).hexdigest()
for i,t,a in featured:
 b=gzip.decompress(base64.b64decode(json.loads((root/f'{i}.json').read_text())))
 out.append(dict(id=i,title=t,author=a,lang='en',shelf=1,row=2,url=f'https://www.gutenberg.org/cache/epub/{i}/pg{i}.txt',sha256=digest(b)))
order=sorted(raw,key=lambda e:(e['lang']!='en',e['author'].split()[-1].strip(',.').lower(),e['author'],e['title']))
bays=[(b,r) for b in range(1,7) for r in range(1,6) if (b,r)!=(1,2)]
folder=root/'books'
folder.mkdir(exist_ok=True)
for old in folder.glob('row-*.bin'):old.unlink()
for j,(bay,row) in enumerate(bays):
 packed=bytearray()
 filename=f'books/row-{bay}-{row}.bin'
 for src in order[round(j*len(order)/len(bays)):round((j+1)*len(order)/len(bays))]:
  e={key:src[key] for key in ('id','title','author','lang','url')}
  i=e['id']
  b=(source/f'{i}.txt').read_bytes()
  assert '*** START OF' in b.decode() and '*** END OF' in b.decode() and len(b)>10000
  item=gzip.compress(b,compresslevel=6,mtime=0)
  e.update(file=filename,offset=len(packed),bytes=len(item),sha256=digest(b),shelf=bay,row=row)
  out.append(e)
  packed.extend(item)
 (root/filename).write_bytes(packed)
(root/'catalogue.json').write_text(json.dumps(out,ensure_ascii=False,indent=1)+'\n')
print(f"{len(out)} books incl {sum(e['lang']=='de' for e in out)} German titles")
