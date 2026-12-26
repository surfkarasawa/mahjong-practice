# 重みの .pt から start/event/main/calls の ONNX と init.bin を作る: python export_weights.py <重み.pt> <出力先> <manifest.json>
import sys,os,json,warnings,torch; ref,out,man=sys.argv[1:4]
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import mods; from mods import *
warnings.filterwarnings('ignore'); torch.set_grad_enabled(False)
_o=mods.load_fast; mods.load_fast=lambda r=ref:_o(ref); f=mods.load_fast()
M=json.load(open(man)); os.makedirs(out,exist_ok=True)
DT=dict(float=torch.float32,int8=torch.int8,uint8=torch.uint8,int16=torch.int16,int32=torch.int32,int64=torch.int64)
def a(k,**d): return tuple(torch.zeros([d.get(s,s) for s in sh],dtype=DT[t]) for _,t,sh in M[k]['in'])
def ex(mod,k,**d):
    names=[i[0] for i in M[k]['in']]; dyn={n:{j:s for j,s in enumerate(sh) if isinstance(s,str)} for n,_,sh in M[k]['in']}; dyn={n:v for n,v in dyn.items() if v}
    if k=='calls': dyn['c']={0:'M'}
    torch.onnx.export(mod,a(k,**d),f'{out}/{k}.onnx',input_names=names,output_names=M[k]['out'],opset_version=18,dynamic_axes=dyn,dynamo=False,do_constant_folding=True); print(k,os.path.getsize(f'{out}/{k}.onnx'))
ex(Start(f),'start'); ex(Event(f),'event'); ex(Main(f),'main'); ex(Calls(f),'calls',M=2,T=3)
import numpy as np
f=mods.load_fast(); b=b''; meta={}
for k,t in dict(P=f.P[0],R=f.R[0],K=f.K[0],V=f.V[0]).items():
    x=t.float().contiguous().numpy(); meta[k]=[len(b),list(x.shape)]; b+=x.tobytes()
open(f'{out}/init.bin','wb').write(b); print('init',len(b),meta==M['init'])
