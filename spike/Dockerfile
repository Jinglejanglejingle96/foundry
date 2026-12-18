# Foundry spike agent image: OpenShell's base + tools the agents need.
FROM nvcr.io/nvidia/base/ubuntu:24.04
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates git python3 python3-pip python3-setuptools nodejs npm \
 && npm install -g @anthropic-ai/claude-code \
 && apt-get clean && rm -rf /var/lib/apt/lists/*
USER ubuntu
