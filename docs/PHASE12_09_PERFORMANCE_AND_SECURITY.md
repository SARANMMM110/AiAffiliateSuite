# Phase 12.09 — Performance and Security

**Date:** 2026-11-11

## Performance

- Device: CPU only  
- Lazy MeloTTS language load (one language resident)  
- Single uvicorn worker + process lock around inference  
- First-request model warm can take minutes; subsequent short EN lines ~10s on i5-13420H (measured in smoke test)  
- No duplicate large model copies  

## Security

- Consent required before prepare  
- Ownership checks on voice profiles  
- Upload MIME/size limits retained  
- Engine binds `127.0.0.1` by default  
- Recordings stay on local storage / engine data dir — no cloud speech upload  
- Cross-user isolation via existing voice ownership  
- Delete voice removes local SE when provider is openvoice  

## Cost

- Software/weights: free MIT  
- Inference: local electricity/CPU only  
- AAS credits: unchanged product metering (not a provider invoice)
