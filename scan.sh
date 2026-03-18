#!/usr/bin/env bash
set -euo pipefail

usage() {
    echo "Usage: $0 <directory> [-p port]"
    echo ""
    echo "  directory   Path to the repo / docs directory to scan"
    echo "  -p port     Port to expose the UI on (default: 3000)"
    exit 1
}

[[ $# -lt 1 ]] && usage

DIRECTORY=""
PORT=3000

while [[ $# -gt 0 ]]; do
    case "$1" in
        -p) PORT="$2"; shift 2 ;;
        -h|--help) usage ;;
        *)
            if [[ -z "$DIRECTORY" ]]; then
                DIRECTORY="$1"; shift
            else
                echo "Error: unexpected argument '$1'" >&2; usage
            fi
            ;;
    esac
done

DIRECTORY="$(cd "$DIRECTORY" && pwd)"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
IMAGE_NAME="docula"

echo ""
echo "  Docula - Documentation Health Scanner"
echo "  Scanning: $DIRECTORY"
echo "  UI:       http://localhost:$PORT"
echo ""

needs_build=false
if ! docker image inspect "$IMAGE_NAME" &>/dev/null; then
    needs_build=true
else
    image_ts=$(docker inspect -f '{{.Created}}' "$IMAGE_NAME" 2>/dev/null)
    image_epoch=$(date -d "$image_ts" +%s 2>/dev/null || date -j -f "%Y-%m-%dT%H:%M:%S" "${image_ts%%.*}" +%s 2>/dev/null || echo 0)
    dockerfile_epoch=$(stat -c %Y "$SCRIPT_DIR/Dockerfile" 2>/dev/null || stat -f %m "$SCRIPT_DIR/Dockerfile" 2>/dev/null || echo 0)
    if [[ "$dockerfile_epoch" -gt "$image_epoch" ]]; then
        needs_build=true
    fi
    newest_src=$(find "$SCRIPT_DIR/src" -type f -printf '%T@\n' 2>/dev/null | sort -rn | head -1 || stat -f %m $(find "$SCRIPT_DIR/src" -type f | head -1) 2>/dev/null || echo 0)
    newest_src=${newest_src%.*}
    if [[ "$newest_src" -gt "$image_epoch" ]]; then
        needs_build=true
    fi
fi

if $needs_build; then
    echo "  Building image..."
    docker build -t "$IMAGE_NAME" "$SCRIPT_DIR"
    echo ""
fi

run_args=( run --rm -it -p "${PORT}:3000" -v "${DIRECTORY}:/data:ro" )

[[ -n "${OPENAI_API_KEY:-}" ]]    && run_args+=( -e "OPENAI_API_KEY=$OPENAI_API_KEY" )
[[ -n "${ANTHROPIC_API_KEY:-}" ]] && run_args+=( -e "ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY" )

run_args+=( "$IMAGE_NAME" )

echo "  Starting container... (Ctrl+C to stop)"
echo ""

docker "${run_args[@]}"
