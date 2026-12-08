#!/bin/bash
# usage: alle_tests.sh <quest-dir>   (alle Tests muessen gruen sein, vor jedem Deploy)
export QUEST_DIR=$(readlink -f "${1:-/workspace/recht_quest/wt_deploy/quest}"); export QUEST_SCREEN_DIR=/tmp/scr_all/; unset QUEST_EXPECT_FALLBILD
mkdir -p $QUEST_SCREEN_DIR; T=$(dirname $(readlink -f $0)); P=${QUEST_PORT_BASE:-8900}; rc=0
for t in test_quest test_glossar_echt test_glossar_vorschau test_glossar_varianten test_langfaelle_vorschau test_bilder; do
  P=$((P+1)); QUEST_PORT=$P python3 $T/$t.py >/tmp/scr_all/$t.log 2>&1 && echo "OK   $t" || { echo "FAIL $t"; tail -4 /tmp/scr_all/$t.log; rc=1; }
done
sed "s#/workspace/recht_quest/wt_muster/quest#$QUEST_DIR#;s#8795#$((P+1))#g;s#/workspace/recht_quest/screens_vorschau_muster/#/tmp/scr_all/#;s#@@TOOLS@@#$T#" $T/test_muster_vorschau.py > /tmp/scr_all/m.py
python3 /tmp/scr_all/m.py >/tmp/scr_all/m.log 2>&1 && echo "OK   test_muster" || { echo "FAIL test_muster"; tail -4 /tmp/scr_all/m.log; rc=1; }
[ -f $QUEST_DIR/erfolge.js ] && { QUEST_PORT=$((P+2)) QUEST_SCREEN_DIR_XP=/tmp/scr_all/xp/ python3 $T/test_erfolge.py >/tmp/scr_all/test_erfolge.log 2>&1 && echo "OK   test_erfolge" || { echo "FAIL test_erfolge"; tail -4 /tmp/scr_all/test_erfolge.log; rc=1; }; }
[ -f $QUEST_DIR/paragraphen_daten.js ] && { QUEST_PORT=$((P+3)) python3 $T/test_paragraphen.py >/tmp/scr_all/test_paragraphen.log 2>&1 && echo "OK   test_paragraphen" || { echo "FAIL test_paragraphen"; tail -4 /tmp/scr_all/test_paragraphen.log; rc=1; }; }
QUEST_PORT=$((P+4)) python3 $T/test_gliederung.py >/tmp/scr_all/test_gliederung.log 2>&1 && echo "OK   test_gliederung" || { echo "FAIL test_gliederung"; tail -4 /tmp/scr_all/test_gliederung.log; rc=1; }
n=$(grep -lE "lehrer_hinweis|quelle_alt|nicht belegt" $QUEST_DIR/*.js $QUEST_DIR/index.html 2>/dev/null | wc -l); [ "$n" = 0 ] && echo "OK   teacher grep 0" || { echo "FAIL teacher grep $n"; rc=1; }
exit $rc
