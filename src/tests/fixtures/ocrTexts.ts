// Text fixtures are intentionally separate from synthetic label images.
// The UI always runs real OCR against generated sample images.
export const senderRecipient = `DHL EXPRESS
SHIP FROM
SAMPLE SUPPLIES
11 WAREHOUSE ROAD
HAMILTON ON L8P 1A1
SHIP TO
GRACE KIM
UNIT 1011
99 BELLEVUE AVENUE
TORONTO ON M5T 2N8
TRACKING 1234567890`;
export const unknownCourier = `PARCEL SERVICE
DELIVER TO: LEILA HADDAD
#1006
99 BELLEVUE AVENUE
TORONTO ON M5T 2N8
REF XQ-998821`;
export const ambiguousCourier = `UPS FEDEX
SHIP TO: MAYA CHEN
UNIT 1001
99 BELLEVUE AVENUE
TORONTO ON M5T 2N8`;
export const amazonThreeLine = `AMAZON LOGISTICS
SHIP TO
VENKATA AATHEE
UNIT 11, 99 BELLEVUE AVENUE
M5T 2N8 TORONTO ON
TBA123456789012`;
export const amazonThreeLineNoAnchor = `AMAZON LOGISTICS
VENKATA AATHEE
11 99 BELLEVUE AVENUE
PINCODE M5T 2N8 TORONTO ON
TBA123456789012`;
export const amazonWrongBuilding = `AMAZON LOGISTICS
VENKATA AATHEE
UNIT 11, 200 QUEEN STREET WEST
M5T 2N8 TORONTO ON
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
