export PATH=$HOME/.local/node/bin:/usr/local/bin:/usr/bin:/bin
cd /mnt/c/J33V35/foundry/spike
docker build -t foundry-agent:spike -f Dockerfile . 2>&1 | tail -6
docker run --rm --entrypoint bash foundry-agent:spike -lc 'python3 -c "import setuptools,pip; print(\"pip\", pip.__version__, \"setuptools\", setuptools.__version__)"' 2>&1 | tail -2
