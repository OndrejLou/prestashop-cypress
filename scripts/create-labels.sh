#!/usr/bin/env bash
# Založí štítky issues (část 5.2 a 5.4 návrhu). Spouští lead tester jednou, potřebuje přihlášené gh.
set -euo pipefail
create() { gh label create "$1" --color "$2" --description "$3" --force; }
create nightly-fail  B60205 "Spadlý test v noční regresi"
create flaky         FBCA04 "Test v karanténě, nestabilní"
create shop-bug      D93F0B "Chyba shopu"
create release       0E8A16 "Release ověření"
create pipeline      5319E7 "Problém pipeline"
create cause:shop-bug    D93F0B "Příčina: chyba shopu"
create cause:test-bug    C5DEF5 "Příčina: chyba testu"
create cause:test-data   C5DEF5 "Příčina: shop změnil data"
create cause:flaky       FBCA04 "Příčina: nestabilní test"
create cause:environment BFDADC "Příčina: prostředí"
create cause:pipeline    5319E7 "Příčina: pipeline"
