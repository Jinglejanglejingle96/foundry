export PATH=$HOME/.local/node/bin:$PATH
ls ~/.openclaw-foundry/workspace 2>&1 | head
timeout 60 openclaw --profile foundry agents delete main --json </dev/null 2>&1 | tail -2
timeout 60 openclaw --profile foundry agents add main --non-interactive --workspace ~/.openclaw-foundry/workspace --model anthropic/claude-haiku-5-5 </dev/null 2>&1 | tail -2
