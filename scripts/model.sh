#!/bin/zsh
# Gradi 3D model iz izvora u izvor/: puni (telo) i laki za telefone (telo-lak). Traje oko minut.
# Potrebno: Blender 4+ i Python 3.10+ sa paketima iz pipeline/requirements.txt
#   python3 -m venv .rad/py && .rad/py/bin/pip install -r pipeline/requirements.txt
#   BLENDER=/putanja/do/blender PY=.rad/py/bin/python scripts/model.sh
set -e
cd "$(dirname "$0")/.."
RAD=${RAD:-.rad}
PY=${PY:-$RAD/py/bin/python}
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
GLAVA=izvor/herkules-farnese-kas701.stl

# izvori se preuzimaju jednom, u tačno onoj verziji od koje je model napravljen
preuzmi() {
  [[ -f "$1" ]] || curl -fL --retry 3 -o "$1" "$2"
  echo "$3  $1" | shasum -a 256 -c - > /dev/null || { echo "Izvor $1 nije očekivana verzija"; exit 1 }
}
preuzmi izvor/Z-Anatomy.zip \
  https://raw.githubusercontent.com/Z-Anatomy/Models-of-human-anatomy/bb293be456f6d2245191f37752d14ec76894740d/Z-Anatomy.zip \
  e029688545627bd0214b269e1063143abb580aad72b2c2445d6d8a9a0d9da736
preuzmi $GLAVA \
  "https://upload.wikimedia.org/wikipedia/commons/6/62/Ubekendt%2C_Herakles_fra_statue_af_Herakles_Farnese_typen%2C_%2C_KAS701%2C_Statens_Museum_for_Kunst%2C_3D_model.stl" \
  582bf914ba61ef18e99453450fcf62449b903110726d3b9882c8d8052b6576a8

mkdir -p "$RAD/izvor" "$RAD/sirovo" "$RAD/puni" "$RAD/laki"

gotovo=($RAD/sirovo/*.npz(N))
if (( ! $#gotovo )); then
  unzip -qo izvor/Z-Anatomy.zip -d "$RAD/izvor"
  BLEND=$(find "$RAD/izvor" -name Startup.blend | head -1)
  pids=()
  for deo in muscle bone insertion joint region viscera; do
    "$BLENDER" --background --factory-startup --disable-autoexec --python pipeline/01_extract.py -- "$BLEND" $deo "$RAD/sirovo" > "$RAD/$deo.log" 2>&1 &
    pids+=($!)
  done
  for p in $pids; do wait $p || { echo "Izdvajanje nije uspelo, vidi $RAD/*.log"; exit 1 }; done
fi

"$PY" pipeline/02_build.py "$RAD/sirovo" "$RAD/puni" --head "$GLAVA" --rays 64 & puni=$!
"$PY" pipeline/02_build.py "$RAD/sirovo" "$RAD/laki" --head "$GLAVA" --rays 40 --lod 0.42 --headtris 22000 & laki=$!
wait $puni; wait $laki
IZLAZ=${IZLAZ:-public/model}
mkdir -p "$IZLAZ"
node pipeline/03_pack.mjs "$RAD/puni" "$IZLAZ/telo.glb" "$IZLAZ/telo.json"
node pipeline/03_pack.mjs "$RAD/laki" "$IZLAZ/telo-lak.glb" "$IZLAZ/telo-lak.json"
