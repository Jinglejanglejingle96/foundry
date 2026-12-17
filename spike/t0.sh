#!/bin/bash
# Spike test 0: default policy, capture the sandbox container's own log.
( for i in $(seq 1 40); do
    c=$(docker ps -aq --filter name=spike0 | head -1)
    [ -n "$c" ] && { sleep 6; docker logs "$c" > /tmp/spike0.log 2>&1; break; }
    sleep 0.5
  done ) &
openshell sandbox create --name spike0 --no-keep -- echo SANDBOX_OK 2>&1 | grep -v "Pulling image" | tail -8
wait
echo "--- container log ---"
tail -25 /tmp/spike0.log
docker ps -a --format '{{.Names}}' | head
