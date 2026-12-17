#!/bin/bash
# Usage from Windows: wsl -d Ubuntu -- bash /mnt/c/J33V35/foundry/spike/run.sh <script-name-in-spike-folder>
# Copies the script into WSL with Unix line endings, sets PATH for the WSL Node/OpenClaw, runs it.
export PATH=$HOME/.local/node/bin:/usr/local/bin:/usr/bin:/bin
mkdir -p ~/foundry-spike
tr -d '\r' < "/mnt/c/J33V35/foundry/spike/$1" > ~/foundry-spike/"$1"
cd ~/foundry-spike && shift_name=$1 && shift && bash "$shift_name" "$@"
