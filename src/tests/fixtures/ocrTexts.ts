// Text fixtures are intentionally separate from synthetic label images.
// The UI always runs real OCR against generated sample images.
export const senderRecipient = `DHL EXPRESS
SHIP FROM
SAMPLE SUPPLIES
11 WAREHOUSE ROAD
HAMILTON ON L8P 1A1
SHIP TO
JULIE TOTH
UNIT 216
525 ADELAIDE ST W
TORONTO ON M5V 0N7
TRACKING 1234567890`;
export const unknownCourier = `PARCEL SERVICE
DELIVER TO: JESSICA BARWELL
#103
525 ADELAIDE ST W
TORONTO ON M5V 0N7
REF XQ-998821`;
export const ambiguousCourier = `UPS FEDEX
SHIP TO: YASMEEN FERRIS
UNIT 335
525 ADELAIDE ST W
TORONTO ON M5V 0N7`;
export const amazonThreeLine = `AMAZON LOGISTICS
SHIP TO
VENKATA AATHEE
UNIT 11, 525 ADELAIDE ST W
M5V 0N7 TORONTO ON
TBA123456789012`;
export const amazonThreeLineNoAnchor = `AMAZON LOGISTICS
VENKATA AATHEE
11 525 ADELAIDE ST W
PINCODE M5V 0N7 TORONTO ON
TBA123456789012`;
export const amazonWrongBuilding = `AMAZON LOGISTICS
VENKATA AATHEE
UNIT 11, 200 QUEEN STREET WEST
M5V 0N7 TORONTO ON
TBA123456789012`;
export const amazonNoisyTbc = `s i $ #,
ford
< 8 . |
| Copa : \\
- supa A : : Sn
gl! 575 ;
Ee
3 id
3 Koo : x
19
) ; ;
1)
)
YYZ1 [1oibs [12/03 |IEIN0
Venkata Aathee
11-99 Bellevue Avenue
M5T 2N8 Toronto , Ontario Canada
ue
iE
[CEs
; [TE
(He iL
| | | re
a
TBC121645496009
DONS YCLE 1`;
export const amazonNoisyName = `BL, J
Fr § I £ Po i Ps ’ F
1 “ w= ’
1 »3
; 1.3 Lbs DONS
1 Venkata Aathee
11-99 Bellevue Avenue x
MST 2N8 Toronto , Ontarlo Canada k"
a # 5 ah ATS
9 CNEL ARE -
rr’ © EC 9 fad To PY (0 ad. / SliepuUn pie ‘oe
At per`;

export const amazonWeightBeforeName = `ast &free
delivry
aison apide
t grauite
ovie & tv
treaning
ns eiséries en line
rine
YYZ1
2.1 Lbs
12/09
ARI ARMANI
525 ADELAIDE ST W
SUITE 1127
M5V ON7 TORONTO , Ontario Canada
DON8
TBC135474541009
DON8
CYCLE 1
ist ¿ free
delvery
isol rapide
t grtuite
NxRDvz3FY
1/1051
YXU1
D 0N8
TBC 135474541009`;

export const upsBilingualDestination = `VIO
MRAL
SOIN
3042280
4280 HARVESTER ROAD
BURLINGTON
ON L7LSZ5
_ SHIPMONK
TO/DEST
6474567700
RANJEET MASSEY
1219
1219-525 ADELAIDE ST W
TORONTO ON M5VON7
1 LB
1 OF/DE 1
SHPAINO EXP
1291 97CK KMH
SHPWT/POMS ENVOI: 1 LB *
DWT/PVOL: 13.9,1
CAN 457 9 -02
UPS STANDARD
TRK#/NOSUIVI: 1Z 429 197 20 2961 2542
BLG/FACT.: P/P
Reference No.1: - 74
TM
XOL 26.12.08
NV45 60.0A 12/2026*
RANJEET MASSEY
LES
SSSS - SSS -SSS
0598 M0 NO131`;

export const icsCourierStandaloneUnit = `ICS COURIER
M5VON7
12345
ision Inc. er Ave.
• ON M8Z4X6
To:
Contact:
Tel.:
(585) 385-6810
Kirean Neath
525 Adelaide Street West
1527
Toronto
12/ 9/2026
1
ce:
Weight(Kg): .06
M5V ON7
50`;

export const fleetOpticsStandaloneUnit = `EBZODEELODLNOS
LLL -0
BEl
69:00 11/Z1
81S9LLXO
ROM
DI
DSV SOLUTIONS ING.
8590 AIRPORT RD
BRAMPTON, ON LOT БA3
TO
JULIE TOTH
525 ADELAIDE ST W
216
TORONTO, ON
M5V 0N7
CUSTOMER PO#
OUR ORDER # 515972279
SPECIAL INSTRUCTIONS INSTRUCTIONS SPECIALES
SEPHORA
FleetOptics
NEXT DAY
M5V
TOR
PRO # SON10013340283
Plece
1
0f
1
D8Q -v4.08-CarO-ZP2-1.02`;

export const fleetOpticsDifferentAddress = `6655
000001221121
303
FLEETOPTICS
FROM/DE
SVP Sports
400 Harry Walker Parkway South
Newmarket, ON L3Y9E9
TO/À
SVP Sports Oil
yin Ground
Anirudh S
50 Bruyeres Mews
1107
Toronto, ON M5VOH8
1209321
2562
TSCE 6522
SPECIAL INSTRUCTIONS INSTRUCTIONS SPECIALES
FOXGROUND
ON`;
