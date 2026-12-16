"""One-time conversion of SkelGym T1.27/seed42. No training. Run from project root.
Requires torch, onnx and onnxruntime (conversion tools only, not backend runtime).
"""
from pathlib import Path
import importlib.util,json,hashlib
import numpy as np
import torch
import onnxruntime as ort
root=Path(__file__).resolve().parents[1]
source=Path(__file__).parent/'vendor/skelgym_transformer.py'
spec=importlib.util.spec_from_file_location('skelgym',source);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
import argparse
p=argparse.ArgumentParser();p.add_argument('package',type=Path);args=p.parse_args()
checkpoint=torch.load(args.package/'best_checkpoint.pt',map_location='cpu',weights_only=True)
state=checkpoint['model_state_dict']; dim=state['input_proj.weight'].shape[1]
config=json.loads((args.package/'config.json').read_text())
model=module.TransformerModel(dim,state['fc.4.weight'].shape[0],d_model=config['model_kwargs']['hidden_dim'],nhead=config['model_kwargs']['nhead'],num_layers=config['model_kwargs']['num_layers'],dim_feedforward=state['transformer_encoder.layers.0.linear1.weight'].shape[0],dropout=0.2)
model.load_state_dict(state,strict=True);model.eval()
norm=np.load(args.package/'normalization.npz',allow_pickle=False)
class Export(torch.nn.Module):
 def __init__(self):
  super().__init__();self.model=model;self.register_buffer('mean',torch.tensor(norm['mean']));self.register_buffer('std',torch.tensor(norm['std']).clamp_min(1e-6))
 def forward(self,x):return self.model((x-self.mean)/self.std)
wrapped=Export().eval();torch.backends.mha.set_fastpath_enabled(False)
out=root/'frontend/public/vision/classifier';out.mkdir(parents=True,exist_ok=True)
torch.manual_seed(42);example=torch.rand(1,32,dim)*np.pi
with torch.no_grad():
 torch.onnx.export(wrapped,example,out/'skelgym.onnx',input_names=['features'],output_names=['logits'],opset_version=17,dynamo=False)
 expected=wrapped(example).numpy()
session=ort.InferenceSession(str(out/'skelgym.onnx'),providers=['CPUExecutionProvider'])
actual=session.run(None,{'features':example.numpy()})[0]
np.testing.assert_allclose(actual,expected,atol=3e-5,rtol=3e-5)
labels=['barbell biceps curl','bench press','chest fly machine','deadlift','decline bench press','hammer curl','hip thrust','incline bench press','lat pulldown','lateral raise','leg extension','leg raises','plank','pull Up','push-up','romanian deadlift','russian twist','shoulder press','squat','t bar row','tricep Pushdown','tricep dips']
manifest={'model':'SkelGym Transformer T1.27 seed42','license':'MIT','repository':'https://github.com/nxc1802/Gym_Classification','checkpoint':'full_retrain/packages/T1.27/seed42/best_checkpoint.pt','revision':'efec96b20e461c9c36a6efbe3268df4e9fd01c05','checkpoint_sha256':hashlib.sha256((args.package/'best_checkpoint.pt').read_bytes()).hexdigest(),'onnx_sha256':hashlib.sha256((out/'skelgym.onnx').read_bytes()).hexdigest(),'feature':'angle_3d','seq_len':32,'feature_dim':dim,'labels':labels,'normalization':'training mean/std embedded in ONNX','pose_model':'MediaPipe Pose Heavy','max_conversion_error':float(abs(actual-expected).max())}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps({'onnx_bytes':(out/'skelgym.onnx').stat().st_size,'conversion_max_error':manifest['max_conversion_error'],'classes':len(labels)}))
