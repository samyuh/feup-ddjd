#!/usr/bin/env bash
# Compile the original artwork into standalone 4K game maps. Requires FFmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/maps
compile(){
 ffmpeg -y -loglevel error -i "$1" -vf "${3:-}scale=4096:4096:flags=lanczos" -c:v libwebp -quality 94 -compression_level 3 "public/maps/$2.webp"
}
sheet(){
 local src="scripts/art/$1.png"
 shift
 local n=0
 for tile in "$@"; do
  compile "$src" "$tile" "crop=iw/2:ih/2:$((n%2))*iw/2:$((n/2))*ih/2,"
  ((n+=1))
 done
}
sheet surfaces moss limestone gravel slate &
surfaces=$!
sheet woodland pine ivy oats bramble &
woodland=$!
sheet foliage crown fern tuft poppy &
foliage=$!
compile "../obsdia-unity/Assets/Models/Textures/companion_emission_map.png" agathe
compile "../obsdia-unity/Assets/Models/Textures/mc_emission_map 1.png" galena
ffmpeg -y -loglevel error -i scripts/art/dawn.png -vf scale=4096:2304:flags=lanczos -q:v 1 -pix_fmt yuvj444p public/dawn.jpg
wait "$surfaces"
wait "$woodland"
wait "$foliage"
