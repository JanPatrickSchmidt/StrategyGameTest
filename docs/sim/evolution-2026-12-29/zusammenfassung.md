
> calibrate:evolution
> node tools/sim/run.mjs --entry evolutionCalibrationCli --repeats 200 --seeds 1,2,3,4,5 --out docs/sim/evolution-2026-12-29

Evolutions-Kalibrierung über 5 Seeds (1, 2, 3, 4, 5): je Seed 200 Paarungen je Probe × 2 Seiten, zusammen 288000 Kämpfe, Begleitung 0/4/8 Gold (★1), höchstens 5 Einheiten. Zielbereiche (Vorschlag F90): Stufe 2 gegen Grundform 75–95 %, Stufe 3 gegen Grundform ★2 85–100 %, Ast A gegen Ast B 40–60 %.
„zusammen“ = alle Seeds addiert, Bewertung danach; „Ausreißer“ = Seeds, in denen die Probe allein „zu stark“ oder „zu schwach“ ist; * = Wirkung auch außerhalb des Kampfes (nicht gemessen).

| Karte | Probe | Stufe | gegen | Seed 1 | Seed 2 | Seed 3 | Seed 4 | Seed 5 | zusammen | 95-%-Bereich | Ziel | Bewertung | Ausreißer |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Lehrling | Stufe | Feuerschüler (★1 Stufe 2 A) | ★1 Grundform | 82.0 % | 85.5 % | 83.8 % | 84.3 % | 84.5 % | 84.0 % | 81.6–86.1 % | 75–95 % | ok | – |
| Lehrling | Stufe | Heilschüler (★1 Stufe 2 B) | ★1 Grundform | 78.5 % | 80.8 % | 80.0 % | 80.0 % | 81.8 % | 80.2 % | 77.6–82.6 % | 75–95 % | ok | – |
| Lehrling | Stufe | Flammenadept (★2 Stufe 3 A) | ★2 Grundform | 99.5 % | 98.8 % | 99.0 % | 99.5 % | 99.0 % | 99.2 % | 98.4–99.6 % | 85–100 % | ok | – |
| Lehrling | Stufe | Feldheiler (★2 Stufe 3 B) | ★2 Grundform | 100.0 % | 99.0 % | 98.8 % | 98.3 % | 98.8 % | 99.0 % | 98.1–99.4 % | 85–100 % | ok | – |
| Lehrling | Äste | Feuerschüler / Heilschüler (★1 Stufe 2 A) | ★1 Stufe 2 B | 56.5 % | 56.5 % | 61.0 % | 62.5 % | 62.3 % | 59.8 % | 56.7–62.7 % | 40–60 % | unsicher | – |
| Lehrling | Äste | Flammenadept / Feldheiler (★2 Stufe 3 A) | ★2 Stufe 3 B | 59.5 % | 61.0 % | 62.7 % | 65.5 % | 62.7 % | 62.3 % | 59.3–65.3 % | 40–60 % | unsicher | – |
| Totengräber | Stufe | Leichenrufer (★1 Stufe 2 A) | ★1 Grundform | 94.0 % | 93.8 % | 91.5 % | 93.5 % | 92.3 % | 93.0 % | 91.2–94.4 % | 75–95 % | ok | – |
| Totengräber | Stufe | Seelenwächter (★1 Stufe 2 B) | ★1 Grundform | 94.3 % | 90.8 % | 91.3 % | 93.5 % | 94.3 % | 92.8 % | 91.0–94.2 % | 75–95 % | ok | – |
| Totengräber | Stufe | Totenbeschwörer (★2 Stufe 3 A) | ★2 Grundform | 100.0 % | 99.8 % | 100.0 % | 99.5 % | 99.0 % | 99.7 % | 99.0–99.9 % | 85–100 % | ok | – |
| Totengräber | Stufe | Grabwächter (★2 Stufe 3 B) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Totengräber | Äste | Leichenrufer / Seelenwächter (★1 Stufe 2 A) | ★1 Stufe 2 B | 44.8 % | 48.3 % | 43.5 % | 49.3 % | 50.2 % | 47.2 % | 44.1–50.3 % | 40–60 % | ok | – |
| Totengräber | Äste | Totenbeschwörer / Grabwächter (★2 Stufe 3 A) | ★2 Stufe 3 B | 43.3 % | 44.5 % | 39.0 % | 41.3 % | 43.8 % | 42.4 % | 39.3–45.4 % | 40–60 % | unsicher | – |
| Taschendieb | Stufe | Halsabschneider (★1 Stufe 2 A) | ★1 Grundform | 86.5 % | 83.5 % | 88.8 % | 90.8 % | 87.5 % | 87.4 % | 85.2–89.3 % | 75–95 % | ok | – |
| Taschendieb | Stufe | Langfinger * (★1 Stufe 2 B) | ★1 Grundform | 86.3 % | 87.3 % | 86.3 % | 85.5 % | 87.5 % | 86.6 % | 84.3–88.5 % | 75–95 % | ok | – |
| Taschendieb | Stufe | Meuchler (★2 Stufe 3 A) | ★2 Grundform | 98.5 % | 98.3 % | 98.5 % | 98.5 % | 98.5 % | 98.5 % | 97.5–99.1 % | 85–100 % | ok | – |
| Taschendieb | Stufe | Diebesfürst * (★2 Stufe 3 B) | ★2 Grundform | 99.5 % | 98.5 % | 99.5 % | 99.8 % | 99.3 % | 99.3 % | 98.6–99.7 % | 85–100 % | ok | – |
| Taschendieb | Äste | Halsabschneider / Langfinger * (★1 Stufe 2 A) | ★1 Stufe 2 B | 49.5 % | 52.5 % | 45.3 % | 51.2 % | 52.0 % | 50.1 % | 47.0–53.2 % | 40–60 % | ok | – |
| Taschendieb | Äste | Meuchler / Diebesfürst * (★2 Stufe 3 A) | ★2 Stufe 3 B | 69.3 % | 65.5 % | 66.8 % | 70.0 % | 65.5 % | 67.4 % | 64.4–70.2 % | 40–60 % | zu stark | 1, 4 |
| Rekrut | Stufe | Vorkämpfer (★1 Stufe 2 A) | ★1 Grundform | 84.8 % | 86.3 % | 82.0 % | 85.8 % | 87.3 % | 85.2 % | 82.9–87.3 % | 75–95 % | ok | – |
| Rekrut | Stufe | Wachposten (★1 Stufe 2 B) | ★1 Grundform | 93.5 % | 92.0 % | 94.3 % | 95.3 % | 93.0 % | 93.6 % | 91.9–95.0 % | 75–95 % | ok | – |
| Rekrut | Stufe | Klingenmeister (★2 Stufe 3 A) | ★2 Grundform | 96.0 % | 95.5 % | 95.3 % | 94.0 % | 95.0 % | 95.2 % | 93.6–96.3 % | 85–100 % | ok | – |
| Rekrut | Stufe | Torwächter (★2 Stufe 3 B) | ★2 Grundform | 99.5 % | 100.0 % | 99.8 % | 99.3 % | 99.8 % | 99.7 % | 99.0–99.9 % | 85–100 % | ok | – |
| Rekrut | Äste | Vorkämpfer / Wachposten (★1 Stufe 2 A) | ★1 Stufe 2 B | 47.3 % | 42.5 % | 42.8 % | 43.3 % | 49.5 % | 45.1 % | 42.0–48.1 % | 40–60 % | ok | – |
| Rekrut | Äste | Klingenmeister / Torwächter (★2 Stufe 3 A) | ★2 Stufe 3 B | 37.8 % | 40.8 % | 40.3 % | 39.0 % | 37.3 % | 39.0 % | 36.0–42.1 % | 40–60 % | unsicher | – |
| Schildknappe | Stufe | Schildträger (★1 Stufe 2 A) | ★1 Grundform | 86.8 % | 87.3 % | 86.5 % | 87.3 % | 87.8 % | 87.1 % | 84.9–89.0 % | 75–95 % | ok | – |
| Schildknappe | Stufe | Bannerknappe (★1 Stufe 2 B) | ★1 Grundform | 86.8 % | 89.8 % | 89.8 % | 88.3 % | 89.0 % | 88.7 % | 86.6–90.5 % | 75–95 % | ok | – |
| Schildknappe | Stufe | Schildmeister (★2 Stufe 3 A) | ★2 Grundform | 99.5 % | 99.0 % | 98.8 % | 98.8 % | 98.0 % | 98.8 % | 97.9–99.3 % | 85–100 % | ok | – |
| Schildknappe | Stufe | Fahnenträger (★2 Stufe 3 B) | ★2 Grundform | 98.8 % | 99.3 % | 99.0 % | 99.8 % | 99.3 % | 99.2 % | 98.4–99.6 % | 85–100 % | ok | – |
| Schildknappe | Äste | Schildträger / Bannerknappe (★1 Stufe 2 A) | ★1 Stufe 2 B | 45.0 % | 41.8 % | 42.8 % | 47.8 % | 44.8 % | 44.4 % | 41.3–47.5 % | 40–60 % | ok | – |
| Schildknappe | Äste | Schildmeister / Fahnenträger (★2 Stufe 3 A) | ★2 Stufe 3 B | 46.0 % | 49.0 % | 49.5 % | 47.5 % | 48.3 % | 48.0 % | 45.0–51.1 % | 40–60 % | ok | – |
| Goblin-Plänkler | Stufe | Rottenführer (★1 Stufe 2 A) | ★1 Grundform | 88.5 % | 90.8 % | 90.8 % | 91.3 % | 92.8 % | 90.8 % | 88.8–92.4 % | 75–95 % | ok | – |
| Goblin-Plänkler | Stufe | Zänker (★1 Stufe 2 B) | ★1 Grundform | 88.0 % | 93.8 % | 85.3 % | 91.0 % | 91.8 % | 90.0 % | 87.9–91.7 % | 75–95 % | ok | – |
| Goblin-Plänkler | Stufe | Bandenhäuptling (★2 Stufe 3 A) | ★2 Grundform | 98.8 % | 99.8 % | 99.0 % | 99.0 % | 99.0 % | 99.1 % | 98.3–99.5 % | 85–100 % | ok | – |
| Goblin-Plänkler | Stufe | Dickschädel (★2 Stufe 3 B) | ★2 Grundform | 99.8 % | 99.0 % | 99.5 % | 99.5 % | 100.0 % | 99.6 % | 98.9–99.8 % | 85–100 % | ok | – |
| Goblin-Plänkler | Äste | Rottenführer / Zänker (★1 Stufe 2 A) | ★1 Stufe 2 B | 52.8 % | 55.0 % | 51.7 % | 52.3 % | 54.3 % | 53.2 % | 50.1–56.3 % | 40–60 % | ok | – |
| Goblin-Plänkler | Äste | Bandenhäuptling / Dickschädel (★2 Stufe 3 A) | ★2 Stufe 3 B | 51.5 % | 48.5 % | 52.0 % | 48.5 % | 47.0 % | 49.5 % | 46.4–52.6 % | 40–60 % | ok | – |
| Söldner | Stufe | Haudegen (★1 Stufe 2 A) | ★1 Grundform | 81.0 % | 83.5 % | 83.8 % | 81.8 % | 84.8 % | 83.0 % | 80.5–85.2 % | 75–95 % | ok | – |
| Söldner | Stufe | Leibwächter (★1 Stufe 2 B) | ★1 Grundform | 85.5 % | 86.8 % | 88.5 % | 88.3 % | 90.8 % | 87.9 % | 85.8–89.8 % | 75–95 % | ok | – |
| Söldner | Stufe | Blutsöldner (★2 Stufe 3 A) | ★2 Grundform | 99.8 % | 99.5 % | 99.5 % | 98.3 % | 99.0 % | 99.2 % | 98.4–99.6 % | 85–100 % | ok | – |
| Söldner | Stufe | Schildhauptmann (★2 Stufe 3 B) | ★2 Grundform | 99.8 % | 100.0 % | 99.8 % | 99.8 % | 99.8 % | 99.8 % | 99.3–99.9 % | 85–100 % | ok | – |
| Söldner | Äste | Haudegen / Leibwächter (★1 Stufe 2 A) | ★1 Stufe 2 B | 44.0 % | 48.5 % | 48.0 % | 52.0 % | 48.0 % | 48.1 % | 45.0–51.2 % | 40–60 % | ok | – |
| Söldner | Äste | Blutsöldner / Schildhauptmann (★2 Stufe 3 A) | ★2 Stufe 3 B | 54.3 % | 60.0 % | 54.3 % | 55.0 % | 49.3 % | 54.5 % | 51.5–57.6 % | 40–60 % | ok | – |
| Funkenreiter | Stufe | Flammenreiter (★1 Stufe 2 A) | ★1 Grundform | 93.8 % | 91.3 % | 90.0 % | 93.3 % | 95.5 % | 92.8 % | 91.0–94.2 % | 75–95 % | ok | – |
| Funkenreiter | Stufe | Raubreiter * (★1 Stufe 2 B) | ★1 Grundform | 86.5 % | 86.8 % | 87.3 % | 89.5 % | 88.3 % | 87.6 % | 85.5–89.5 % | 75–95 % | ok | – |
| Funkenreiter | Stufe | Feuersturmreiter (★2 Stufe 3 A) | ★2 Grundform | 98.8 % | 98.0 % | 98.5 % | 99.0 % | 97.5 % | 98.4 % | 97.4–99.0 % | 85–100 % | ok | – |
| Funkenreiter | Stufe | Beutefürst * (★2 Stufe 3 B) | ★2 Grundform | 93.8 % | 93.3 % | 92.0 % | 92.0 % | 92.0 % | 92.6 % | 90.8–94.1 % | 85–100 % | ok | – |
| Funkenreiter | Äste | Flammenreiter / Raubreiter * (★1 Stufe 2 A) | ★1 Stufe 2 B | 59.5 % | 57.5 % | 55.5 % | 50.7 % | 59.5 % | 56.5 % | 53.5–59.6 % | 40–60 % | ok | – |
| Funkenreiter | Äste | Feuersturmreiter / Beutefürst * (★2 Stufe 3 A) | ★2 Stufe 3 B | 66.5 % | 63.5 % | 63.0 % | 65.8 % | 67.8 % | 65.3 % | 62.3–68.2 % | 40–60 % | zu stark | 5 |
| Bannerträger | Stufe | Fahnenwächter (★1 Stufe 2 A) | ★1 Grundform | 87.5 % | 84.0 % | 85.3 % | 81.8 % | 79.8 % | 83.7 % | 81.2–85.8 % | 75–95 % | ok | – |
| Bannerträger | Stufe | Schlachtrufer (★1 Stufe 2 B) | ★1 Grundform | 82.3 % | 77.8 % | 78.0 % | 78.0 % | 79.8 % | 79.1 % | 76.5–81.6 % | 75–95 % | ok | – |
| Bannerträger | Stufe | Standartenhüter (★2 Stufe 3 A) | ★2 Grundform | 99.0 % | 98.8 % | 98.3 % | 98.5 % | 99.0 % | 98.7 % | 97.8–99.2 % | 85–100 % | ok | – |
| Bannerträger | Stufe | Kriegsfanfare (★2 Stufe 3 B) | ★2 Grundform | 96.5 % | 94.5 % | 96.0 % | 96.3 % | 95.3 % | 95.7 % | 94.3–96.8 % | 85–100 % | ok | – |
| Bannerträger | Äste | Fahnenwächter / Schlachtrufer (★1 Stufe 2 A) | ★1 Stufe 2 B | 55.0 % | 59.3 % | 57.3 % | 56.5 % | 56.3 % | 56.9 % | 53.8–59.9 % | 40–60 % | ok | – |
| Bannerträger | Äste | Standartenhüter / Kriegsfanfare (★2 Stufe 3 A) | ★2 Stufe 3 B | 59.0 % | 59.5 % | 59.5 % | 60.0 % | 57.5 % | 59.1 % | 56.0–62.1 % | 40–60 % | unsicher | – |
| Hehler | Stufe | Schieber * (★1 Stufe 2 A) | ★1 Grundform | 90.0 % | 91.0 % | 90.3 % | 88.5 % | 91.3 % | 90.2 % | 88.2–91.9 % | 75–95 % | ok | – |
| Hehler | Stufe | Bestecher (★1 Stufe 2 B) | ★1 Grundform | 87.5 % | 84.3 % | 89.0 % | 86.0 % | 87.3 % | 86.8 % | 84.6–88.8 % | 75–95 % | ok | – |
| Hehler | Stufe | Schwarzmarktbaron * (★2 Stufe 3 A) | ★2 Grundform | 97.5 % | 96.3 % | 97.8 % | 96.5 % | 96.8 % | 97.0 % | 95.7–97.8 % | 85–100 % | ok | – |
| Hehler | Stufe | Drahtzieher (★2 Stufe 3 B) | ★2 Grundform | 99.0 % | 99.3 % | 98.0 % | 98.5 % | 99.8 % | 98.9 % | 98.0–99.4 % | 85–100 % | ok | – |
| Hehler | Äste | Schieber / Bestecher * (★1 Stufe 2 A) | ★1 Stufe 2 B | 52.8 % | 52.0 % | 55.8 % | 52.8 % | 51.2 % | 52.9 % | 49.8–56.0 % | 40–60 % | ok | – |
| Hehler | Äste | Schwarzmarktbaron / Drahtzieher * (★2 Stufe 3 A) | ★2 Stufe 3 B | 56.0 % | 61.0 % | 57.8 % | 65.5 % | 60.5 % | 60.2 % | 57.1–63.1 % | 40–60 % | unsicher | – |
| Waldläuferin | Stufe | Pfeilhagel (★1 Stufe 2 A) | ★1 Grundform | 92.8 % | 89.0 % | 90.6 % | 91.0 % | 93.8 % | 91.4 % | 89.5–93.0 % | 75–95 % | ok | – |
| Waldläuferin | Stufe | Jägerin (★1 Stufe 2 B) | ★1 Grundform | 91.0 % | 91.5 % | 89.0 % | 92.8 % | 93.5 % | 91.5 % | 89.7–93.1 % | 75–95 % | ok | – |
| Waldläuferin | Stufe | Sturmschützin (★2 Stufe 3 A) | ★2 Grundform | 99.0 % | 98.8 % | 98.5 % | 98.0 % | 99.8 % | 98.8 % | 97.9–99.3 % | 85–100 % | ok | – |
| Waldläuferin | Stufe | Meisterschützin (★2 Stufe 3 B) | ★2 Grundform | 98.3 % | 98.5 % | 98.3 % | 98.3 % | 97.5 % | 98.2 % | 97.1–98.8 % | 85–100 % | ok | – |
| Waldläuferin | Äste | Pfeilhagel / Jägerin (★1 Stufe 2 A) | ★1 Stufe 2 B | 47.3 % | 45.8 % | 47.5 % | 49.8 % | 48.0 % | 47.6 % | 44.6–50.7 % | 40–60 % | ok | – |
| Waldläuferin | Äste | Sturmschützin / Meisterschützin (★2 Stufe 3 A) | ★2 Stufe 3 B | 42.0 % | 45.3 % | 44.8 % | 42.5 % | 44.8 % | 43.9 % | 40.8–46.9 % | 40–60 % | ok | – |
| Schildwall-Veteran | Stufe | Bollwerk (★1 Stufe 2 A) | ★1 Grundform | 89.5 % | 87.8 % | 93.5 % | 94.5 % | 93.8 % | 91.8 % | 89.9–93.3 % | 75–95 % | ok | – |
| Schildwall-Veteran | Stufe | Vergelter (★1 Stufe 2 B) | ★1 Grundform | 95.0 % | 97.8 % | 97.0 % | 95.8 % | 96.0 % | 96.3 % | 94.9–97.3 % | 75–95 % | unsicher | – |
| Schildwall-Veteran | Stufe | Unbeugsamer (★2 Stufe 3 A) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Schildwall-Veteran | Stufe | Ahnenrächer (★2 Stufe 3 B) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Schildwall-Veteran | Äste | Bollwerk / Vergelter (★1 Stufe 2 A) | ★1 Stufe 2 B | 51.5 % | 50.0 % | 51.0 % | 53.3 % | 51.5 % | 51.4 % | 48.4–54.5 % | 40–60 % | ok | – |
| Schildwall-Veteran | Äste | Unbeugsamer / Ahnenrächer (★2 Stufe 3 A) | ★2 Stufe 3 B | 53.5 % | 53.0 % | 51.5 % | 51.0 % | 49.8 % | 51.7 % | 48.7–54.8 % | 40–60 % | ok | – |
| Kesselflicker | Stufe | Kesselmeister (★1 Stufe 2 A) | ★1 Grundform | 93.8 % | 95.3 % | 96.8 % | 95.0 % | 94.5 % | 95.0 % | 93.5–96.2 % | 75–95 % | unsicher | – |
| Kesselflicker | Stufe | Funkenbrauer (★1 Stufe 2 B) | ★1 Grundform | 92.5 % | 92.5 % | 95.0 % | 95.0 % | 92.5 % | 93.5 % | 91.8–94.9 % | 75–95 % | ok | – |
| Kesselflicker | Stufe | Werkstattboss (★2 Stufe 3 A) | ★2 Grundform | 100.0 % | 99.5 % | 99.5 % | 99.3 % | 99.5 % | 99.6 % | 98.9–99.8 % | 85–100 % | ok | – |
| Kesselflicker | Stufe | Trankmeister (★2 Stufe 3 B) | ★2 Grundform | 100.0 % | 99.8 % | 99.0 % | 99.5 % | 100.0 % | 99.7 % | 99.0–99.9 % | 85–100 % | ok | – |
| Kesselflicker | Äste | Kesselmeister / Funkenbrauer (★1 Stufe 2 A) | ★1 Stufe 2 B | 47.3 % | 47.3 % | 50.7 % | 47.8 % | 45.5 % | 47.7 % | 44.6–50.8 % | 40–60 % | ok | – |
| Kesselflicker | Äste | Werkstattboss / Trankmeister (★2 Stufe 3 A) | ★2 Stufe 3 B | 55.8 % | 55.3 % | 52.0 % | 53.8 % | 58.5 % | 55.0 % | 52.0–58.1 % | 40–60 % | ok | – |
| Ahnenpfahl | Stufe | Geisterpfahl (★1 Stufe 2 A) | ★1 Grundform | 79.0 % | 78.3 % | 79.3 % | 80.5 % | 79.0 % | 79.2 % | 76.6–81.6 % | 75–95 % | ok | – |
| Ahnenpfahl | Stufe | Kriegstotem (★1 Stufe 2 B) | ★1 Grundform | 91.8 % | 89.0 % | 91.3 % | 92.5 % | 95.8 % | 92.0 % | 90.2–93.6 % | 75–95 % | ok | – |
| Ahnenpfahl | Stufe | Ahnenthron (★2 Stufe 3 A) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Ahnenpfahl | Stufe | Blutpfahl (★2 Stufe 3 B) | ★2 Grundform | 100.0 % | 99.5 % | 99.5 % | 99.3 % | 99.8 % | 99.6 % | 99.0–99.8 % | 85–100 % | ok | – |
| Ahnenpfahl | Äste | Geisterpfahl / Kriegstotem (★1 Stufe 2 A) | ★1 Stufe 2 B | 46.4 % | 43.5 % | 46.8 % | 44.9 % | 45.8 % | 45.5 % | 42.4–48.5 % | 40–60 % | ok | – |
| Ahnenpfahl | Äste | Ahnenthron / Blutpfahl (★2 Stufe 3 A) | ★2 Stufe 3 B | 52.3 % | 52.5 % | 53.8 % | 56.8 % | 53.8 % | 53.8 % | 50.7–56.9 % | 40–60 % | ok | – |
| Klingentänzerin | Stufe | Schleiertänzerin (★1 Stufe 2 A) | ★1 Grundform | 91.5 % | 90.0 % | 92.8 % | 91.3 % | 93.8 % | 91.8 % | 90.0–93.4 % | 75–95 % | ok | – |
| Klingentänzerin | Stufe | Schattenklinge (★1 Stufe 2 B) | ★1 Grundform | 92.0 % | 88.5 % | 89.5 % | 88.8 % | 91.0 % | 90.0 % | 87.9–91.7 % | 75–95 % | ok | – |
| Klingentänzerin | Stufe | Nebelklinge (★2 Stufe 3 A) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Klingentänzerin | Stufe | Todestänzerin (★2 Stufe 3 B) | ★2 Grundform | 95.8 % | 97.0 % | 97.5 % | 97.5 % | 95.8 % | 96.7 % | 95.4–97.6 % | 85–100 % | ok | – |
| Klingentänzerin | Äste | Schleiertänzerin / Schattenklinge (★1 Stufe 2 A) | ★1 Stufe 2 B | 48.3 % | 54.5 % | 45.0 % | 45.3 % | 54.0 % | 49.4 % | 46.3–52.5 % | 40–60 % | ok | – |
| Klingentänzerin | Äste | Nebelklinge / Todestänzerin (★2 Stufe 3 A) | ★2 Stufe 3 B | 52.8 % | 53.3 % | 52.0 % | 53.8 % | 56.8 % | 53.7 % | 50.6–56.8 % | 40–60 % | ok | – |
| Fluchweber | Stufe | Hexer (★1 Stufe 2 A) | ★1 Grundform | 93.5 % | 92.5 % | 92.5 % | 94.3 % | 94.8 % | 93.5 % | 91.8–94.9 % | 75–95 % | ok | – |
| Fluchweber | Stufe | Fluchzöllner * (★1 Stufe 2 B) | ★1 Grundform | 87.8 % | 89.0 % | 89.0 % | 87.3 % | 89.3 % | 88.4 % | 86.3–90.3 % | 75–95 % | ok | – |
| Fluchweber | Stufe | Unheilsbringer (★2 Stufe 3 A) | ★2 Grundform | 99.8 % | 99.5 % | 99.5 % | 100.0 % | 100.0 % | 99.8 % | 99.2–99.9 % | 85–100 % | ok | – |
| Fluchweber | Stufe | Seelenpfänder * (★2 Stufe 3 B) | ★2 Grundform | 99.5 % | 100.0 % | 99.8 % | 99.5 % | 99.3 % | 99.6 % | 99.0–99.8 % | 85–100 % | ok | – |
| Fluchweber | Äste | Hexer / Fluchzöllner * (★1 Stufe 2 A) | ★1 Stufe 2 B | 44.8 % | 43.3 % | 45.8 % | 46.8 % | 48.5 % | 45.8 % | 42.7–48.9 % | 40–60 % | ok | – |
| Fluchweber | Äste | Unheilsbringer / Seelenpfänder * (★2 Stufe 3 A) | ★2 Stufe 3 B | 56.0 % | 53.8 % | 57.0 % | 55.5 % | 53.8 % | 55.2 % | 52.1–58.3 % | 40–60 % | ok | – |
| Runenschmied | Stufe | Runenmeister (★1 Stufe 2 A) | ★1 Grundform | 95.8 % | 93.3 % | 94.0 % | 94.8 % | 93.0 % | 94.2 % | 92.5–95.4 % | 75–95 % | unsicher | – |
| Runenschmied | Stufe | Kriegsschmied (★1 Stufe 2 B) | ★1 Grundform | 87.3 % | 89.5 % | 85.8 % | 90.8 % | 87.5 % | 88.1 % | 86.0–90.0 % | 75–95 % | ok | – |
| Runenschmied | Stufe | Runenfürst (★2 Stufe 3 A) | ★2 Grundform | 99.5 % | 99.8 % | 99.5 % | 99.8 % | 99.5 % | 99.6 % | 99.0–99.8 % | 85–100 % | ok | – |
| Runenschmied | Stufe | Hammerfürst (★2 Stufe 3 B) | ★2 Grundform | 96.5 % | 96.8 % | 97.3 % | 96.5 % | 97.5 % | 96.9 % | 95.6–97.8 % | 85–100 % | ok | – |
| Runenschmied | Äste | Runenmeister / Kriegsschmied (★1 Stufe 2 A) | ★1 Stufe 2 B | 46.3 % | 54.5 % | 54.3 % | 50.5 % | 56.0 % | 52.3 % | 49.2–55.4 % | 40–60 % | ok | – |
| Runenschmied | Äste | Runenfürst / Hammerfürst (★2 Stufe 3 A) | ★2 Stufe 3 B | 55.0 % | 52.5 % | 54.3 % | 54.0 % | 55.5 % | 54.3 % | 51.2–57.3 % | 40–60 % | ok | – |
| Donnerbüchse | Stufe | Kanonier (★1 Stufe 2 A) | ★1 Grundform | 88.0 % | 85.0 % | 87.3 % | 86.0 % | 84.0 % | 86.1 % | 83.8–88.1 % | 75–95 % | ok | – |
| Donnerbüchse | Stufe | Erschütterer (★1 Stufe 2 B) | ★1 Grundform | 84.3 % | 86.0 % | 85.8 % | 82.8 % | 83.3 % | 84.4 % | 82.0–86.5 % | 75–95 % | ok | – |
| Donnerbüchse | Stufe | Großkanonier (★2 Stufe 3 A) | ★2 Grundform | 98.8 % | 98.5 % | 97.5 % | 96.8 % | 97.5 % | 97.8 % | 96.7–98.5 % | 85–100 % | ok | – |
| Donnerbüchse | Stufe | Bergdonner (★2 Stufe 3 B) | ★2 Grundform | 95.3 % | 96.0 % | 94.8 % | 95.5 % | 95.5 % | 95.4 % | 93.9–96.5 % | 85–100 % | ok | – |
| Donnerbüchse | Äste | Kanonier / Erschütterer (★1 Stufe 2 A) | ★1 Stufe 2 B | 51.2 % | 53.3 % | 50.2 % | 48.3 % | 51.7 % | 50.9 % | 47.9–54.0 % | 40–60 % | ok | – |
| Donnerbüchse | Äste | Großkanonier / Bergdonner (★2 Stufe 3 A) | ★2 Stufe 3 B | 50.5 % | 52.0 % | 51.5 % | 50.5 % | 49.0 % | 50.7 % | 47.6–53.8 % | 40–60 % | ok | – |
| Kopfgeldjäger | Stufe | Prämienjäger (★1 Stufe 2 A) | ★1 Grundform | 81.0 % | 87.3 % | 83.0 % | 86.3 % | 84.3 % | 84.4 % | 82.0–86.5 % | 75–95 % | ok | – |
| Kopfgeldjäger | Stufe | Scharfrichter (★1 Stufe 2 B) | ★1 Grundform | 82.0 % | 80.5 % | 80.8 % | 82.3 % | 76.8 % | 80.5 % | 77.9–82.8 % | 75–95 % | ok | – |
| Kopfgeldjäger | Stufe | Kopfgeldbaron (★2 Stufe 3 A) | ★2 Grundform | 93.5 % | 93.5 % | 91.3 % | 96.8 % | 94.5 % | 93.9 % | 92.2–95.2 % | 85–100 % | ok | – |
| Kopfgeldjäger | Stufe | Henker (★2 Stufe 3 B) | ★2 Grundform | 96.8 % | 98.0 % | 97.0 % | 97.3 % | 96.3 % | 97.0 % | 95.8–97.9 % | 85–100 % | ok | – |
| Kopfgeldjäger | Äste | Prämienjäger / Scharfrichter (★1 Stufe 2 A) | ★1 Stufe 2 B | 55.3 % | 56.3 % | 58.8 % | 48.8 % | 54.0 % | 54.6 % | 51.5–57.7 % | 40–60 % | ok | – |
| Kopfgeldjäger | Äste | Kopfgeldbaron / Henker (★2 Stufe 3 A) | ★2 Stufe 3 B | 45.3 % | 45.0 % | 43.0 % | 41.3 % | 43.0 % | 43.5 % | 40.5–46.6 % | 40–60 % | ok | – |
| Meisterdieb | Stufe | Goldene Hand * (★1 Stufe 2 A) | ★1 Grundform | 86.5 % | 89.3 % | 84.0 % | 83.5 % | 85.3 % | 85.7 % | 83.4–87.7 % | 75–95 % | ok | – |
| Meisterdieb | Stufe | Assassine (★1 Stufe 2 B) | ★1 Grundform | 90.5 % | 92.5 % | 90.8 % | 92.0 % | 92.0 % | 91.5 % | 89.7–93.1 % | 75–95 % | ok | – |
| Meisterdieb | Stufe | Diebeskönig * (★2 Stufe 3 A) | ★2 Grundform | 99.0 % | 97.5 % | 99.5 % | 99.3 % | 99.5 % | 99.0 % | 98.1–99.4 % | 85–100 % | ok | – |
| Meisterdieb | Stufe | Schattenmörder (★2 Stufe 3 B) | ★2 Grundform | 95.8 % | 94.3 % | 97.0 % | 94.8 % | 96.5 % | 95.7 % | 94.2–96.7 % | 85–100 % | ok | – |
| Meisterdieb | Äste | Goldene Hand / Assassine * (★1 Stufe 2 A) | ★1 Stufe 2 B | 21.5 % | 24.0 % | 20.0 % | 24.3 % | 22.3 % | 22.4 % | 19.9–25.1 % | 40–60 % | zu schwach | 1, 2, 3, 4, 5 |
| Meisterdieb | Äste | Diebeskönig / Schattenmörder * (★2 Stufe 3 A) | ★2 Stufe 3 B | 36.3 % | 40.3 % | 36.5 % | 36.3 % | 36.5 % | 37.1 % | 34.2–40.2 % | 40–60 % | unsicher | – |
| Mondpriesterin | Stufe | Mondhüterin (★1 Stufe 2 A) | ★1 Grundform | 96.3 % | 95.0 % | 94.5 % | 95.5 % | 97.5 % | 95.8 % | 94.3–96.8 % | 75–95 % | unsicher | – |
| Mondpriesterin | Stufe | Sternenruferin (★1 Stufe 2 B) | ★1 Grundform | 97.0 % | 97.3 % | 96.5 % | 94.0 % | 96.0 % | 96.2 % | 94.8–97.2 % | 75–95 % | unsicher | – |
| Mondpriesterin | Stufe | Hohepriesterin (★2 Stufe 3 A) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Mondpriesterin | Stufe | Sternenzorn (★2 Stufe 3 B) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Mondpriesterin | Äste | Mondhüterin / Sternenruferin (★1 Stufe 2 A) | ★1 Stufe 2 B | 49.3 % | 54.0 % | 51.5 % | 45.3 % | 48.8 % | 49.8 % | 46.7–52.8 % | 40–60 % | ok | – |
| Mondpriesterin | Äste | Hohepriesterin / Sternenzorn (★2 Stufe 3 A) | ★2 Stufe 3 B | 48.8 % | 45.8 % | 49.0 % | 43.3 % | 52.3 % | 47.8 % | 44.7–50.9 % | 40–60 % | ok | – |
| Seelenhirte | Stufe | Seelenhüter (★1 Stufe 2 A) | ★1 Grundform | 97.8 % | 97.3 % | 96.8 % | 96.8 % | 97.3 % | 97.2 % | 95.9–98.0 % | 75–95 % | zu stark | – |
| Seelenhirte | Stufe | Geisterrufer (★1 Stufe 2 B) | ★1 Grundform | 94.0 % | 94.8 % | 92.5 % | 93.8 % | 94.8 % | 94.0 % | 92.3–95.3 % | 75–95 % | unsicher | – |
| Seelenhirte | Stufe | Seelenfürst (★2 Stufe 3 A) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Seelenhirte | Stufe | Ahnenbeschwörer (★2 Stufe 3 B) | ★2 Grundform | 99.0 % | 99.8 % | 99.3 % | 99.5 % | 99.8 % | 99.5 % | 98.8–99.8 % | 85–100 % | ok | – |
| Seelenhirte | Äste | Seelenhüter / Geisterrufer (★1 Stufe 2 A) | ★1 Stufe 2 B | 44.3 % | 51.2 % | 46.0 % | 44.3 % | 49.3 % | 47.0 % | 43.9–50.1 % | 40–60 % | ok | – |
| Seelenhirte | Äste | Seelenfürst / Ahnenbeschwörer (★2 Stufe 3 A) | ★2 Stufe 3 B | 45.5 % | 48.8 % | 47.8 % | 44.5 % | 46.3 % | 46.6 % | 43.5–49.6 % | 40–60 % | ok | – |
| Erzmagier | Stufe | Feuerfürst (★1 Stufe 2 A) | ★1 Grundform | 90.0 % | 93.0 % | 90.8 % | 91.5 % | 92.3 % | 91.5 % | 89.6–93.1 % | 75–95 % | ok | – |
| Erzmagier | Stufe | Zeitweber (★1 Stufe 2 B) | ★1 Grundform | 89.8 % | 92.5 % | 93.0 % | 93.5 % | 91.5 % | 92.0 % | 90.2–93.6 % | 75–95 % | ok | – |
| Erzmagier | Stufe | Inferno (★2 Stufe 3 A) | ★2 Grundform | 98.8 % | 99.0 % | 98.8 % | 99.5 % | 99.5 % | 99.1 % | 98.3–99.5 % | 85–100 % | ok | – |
| Erzmagier | Stufe | Chronomant (★2 Stufe 3 B) | ★2 Grundform | 99.0 % | 99.5 % | 99.5 % | 98.8 % | 99.5 % | 99.3 % | 98.5–99.6 % | 85–100 % | ok | – |
| Erzmagier | Äste | Feuerfürst / Zeitweber (★1 Stufe 2 A) | ★1 Stufe 2 B | 51.2 % | 47.0 % | 49.0 % | 52.3 % | 45.0 % | 48.9 % | 45.8–52.0 % | 40–60 % | ok | – |
| Erzmagier | Äste | Inferno / Chronomant (★2 Stufe 3 A) | ★2 Stufe 3 B | 41.3 % | 43.8 % | 48.0 % | 44.0 % | 44.3 % | 44.3 % | 41.2–47.3 % | 40–60 % | ok | – |
| Champion der Arena | Stufe | Arenafürst (★1 Stufe 2 A) | ★1 Grundform | 95.5 % | 95.3 % | 94.3 % | 94.5 % | 94.8 % | 94.8 % | 93.3–96.1 % | 75–95 % | unsicher | – |
| Champion der Arena | Stufe | Schlächter (★1 Stufe 2 B) | ★1 Grundform | 94.5 % | 93.8 % | 95.0 % | 94.3 % | 94.8 % | 94.5 % | 92.9–95.7 % | 75–95 % | unsicher | – |
| Champion der Arena | Stufe | Unbesiegter (★2 Stufe 3 A) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 100.0 % | 99.6–100.0 % | 85–100 % | ok | – |
| Champion der Arena | Stufe | Arenaschrecken (★2 Stufe 3 B) | ★2 Grundform | 100.0 % | 100.0 % | 100.0 % | 99.5 % | 100.0 % | 99.9 % | 99.4–100.0 % | 85–100 % | ok | – |
| Champion der Arena | Äste | Arenafürst / Schlächter (★1 Stufe 2 A) | ★1 Stufe 2 B | 43.5 % | 45.5 % | 40.0 % | 47.3 % | 40.5 % | 43.4 % | 40.3–46.4 % | 40–60 % | ok | – |
| Champion der Arena | Äste | Unbesiegter / Arenaschrecken (★2 Stufe 3 A) | ★2 Stufe 3 B | 41.0 % | 44.0 % | 47.0 % | 43.8 % | 42.8 % | 43.7 % | 40.7–46.8 % | 40–60 % | ok | – |

| Über alle Karten | Seed 1 | Seed 2 | Seed 3 | Seed 4 | Seed 5 | zusammen | Ziel |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stufe 2 gegen Grundform | 89.2 % | 89.4 % | 89.2 % | 89.7 % | 90.0 % | 89.5 % | 75–95 % |
| Stufe 3 gegen Grundform | 98.7 % | 98.6 % | 98.5 % | 98.5 % | 98.6 % | 98.6 % | 85–100 % |
| Ast A gegen Ast B, Stufe 2 | 48.1 % | 49.3 % | 48.3 % | 48.6 % | 49.5 % | 48.8 % | 40–60 % |
| Ast A gegen Ast B, Stufe 3 | 50.8 % | 51.6 % | 51.4 % | 51.2 % | 51.1 % | 51.2 % | 40–60 % |

| Bewertungen | Seed 1 | Seed 2 | Seed 3 | Seed 4 | Seed 5 | zusammen |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ok | 91 | 90 | 95 | 91 | 86 | 125 |
| unsicher | 51 | 53 | 48 | 51 | 56 | 15 |
| zu stark | 1 | 0 | 0 | 1 | 1 | 3 |
| zu schwach | 1 | 1 | 1 | 1 | 1 | 1 |

Proben je Seed: 144.
