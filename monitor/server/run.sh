#!/usr/bin/env bash
set -e

SERIAL_PORT=${1:-/dev/ttyUSB0}
BAUD=${2:-9600}
HTTP_PORT=${3:-8000}

IMAGE_NAME="monitor-arduino"

echo "----------------------------------------"
echo "Building Docker image: $IMAGE_NAME"
echo "Serial Port: $SERIAL_PORT"
echo "Baud Rate:   $BAUD"
echo "HTTP Port:   $HTTP_PORT"
echo "----------------------------------------"

docker build -t $IMAGE_NAME .

EXTRA_FLAGS=""

# If using /dev/pts/* (virtual serial), we must mount the pts filesystem
if [[ "$SERIAL_PORT" == /dev/pts/* ]]; then
  echo "Detected pseudo-tty ($SERIAL_PORT) → enabling --privileged and /dev/pts bind mount"
  EXTRA_FLAGS="--privileged -v /dev/pts:/dev/pts"
fi

echo "Starting container..."

docker run \
  --rm \
  $EXTRA_FLAGS \
  --device="$SERIAL_PORT" \
  -p "$HTTP_PORT:$HTTP_PORT" \
  $IMAGE_NAME \
  node monitor-arduino.js \
    --serial="$SERIAL_PORT" \
    --baud="$BAUD" \
    --http="$HTTP_PORT"
