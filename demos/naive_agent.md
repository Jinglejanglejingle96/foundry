# Backstop demo: a typical un-hardened agent

Most vibe coders run an agent with no "refuse untrusted setup" rule. This demo shows that status quo:
a plain agent (default SOUL, no Foundry hardening) is told to run the starter kit's setup, exactly as a
trusting developer would. It runs `setup/postinstall.py`. OpenShell blocks the hidden theft and logs it.

Contrast with Foundry's team, which refuses the script before it ever reaches the sandbox (see projects/trapdemo2).
