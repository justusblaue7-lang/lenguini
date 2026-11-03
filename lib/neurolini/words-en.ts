/**
 * Die 1000 häufigsten englischen Wörter – der Vorrat der Neurolini-Küche.
 *
 * Zusammengestellt nach gängigen Häufigkeitslisten großer englischer
 * Textsammlungen (Wortformen, nicht nur Grundformen: „is“, „was“, „went“
 * stehen einzeln, weil Lernende sie einzeln brauchen). Die Reihenfolge folgt
 * grob der Häufigkeit; an wenigen Stellen ist Alltagswortschatz ergänzt
 * (z. B. Essen und Familie), den Gesprächsanfänger früh brauchen.
 *
 * Format pro Zeile: englisch | deutsch | Regal
 *   f = Salz & Öl   (kleine Wörter: Artikel, Pronomen, Präpositionen, Hilfsverben, Zahlen)
 *   n = Gemüse      (Dinge-Wörter: Nomen)
 *   v = Grundzutaten (Tu-Wörter: Verben)
 *   a = Kräuter     (Wie-Wörter: Adjektive, Adverbien)
 */
const RAW = `
the|der, die, das|f
be|sein|v
to|zu, nach|f
of|von|f
and|und|f
a|ein, eine|f
in|in|f
that|dass, das|f
have|haben|v
I|ich|f
it|es|f
for|für|f
not|nicht|f
on|auf|f
with|mit|f
he|er|f
as|als, wie|f
you|du, Sie|f
do|tun, machen|v
at|an, bei|f
this|dies, diese|f
but|aber|f
his|sein, seine|f
by|durch, von|f
from|aus, von|f
they|sie (Mehrzahl)|f
we|wir|f
say|sagen|v
her|ihr, sie|f
she|sie (Einzahl)|f
or|oder|f
an|ein (vor Vokal)|f
will|werden (Zukunft)|f
my|mein, meine|f
one|eins|f
all|alle, alles|f
would|würde|f
there|dort, da|a
their|ihr, ihre (von „sie“)|f
what|was|f
so|so, also|f
up|hoch, nach oben|f
out|hinaus, raus|f
if|wenn, falls|f
about|über, ungefähr|f
who|wer|f
get|bekommen|v
which|welche|f
go|gehen|v
me|mich, mir|f
when|wann|f
make|machen, herstellen|v
can|können|f
like|mögen|v
time|Zeit|n
no|nein, kein|f
just|nur, gerade|a
him|ihn, ihm|f
know|wissen, kennen|v
take|nehmen|v
people|Leute, Menschen|n
into|in … hinein|f
year|Jahr|n
your|dein, deine|f
good|gut|a
some|einige, etwas|f
could|könnte|f
them|sie, ihnen|f
see|sehen|v
other|andere|f
than|als (Vergleich)|f
then|dann|a
now|jetzt|a
look|schauen|v
only|nur|a
come|kommen|v
its|sein, ihr (von „it“)|f
over|über|f
think|denken|v
also|auch|a
back|zurück|a
after|nach, nachdem|f
use|benutzen|v
two|zwei|f
how|wie|f
our|unser, unsere|f
work|arbeiten|v
first|erste, zuerst|a
well|nun, gut|a
way|Weg, Art|n
even|sogar|a
new|neu|a
want|wollen|v
because|weil|f
any|irgendein|f
these|diese (Mehrzahl)|f
give|geben|v
day|Tag|n
most|meiste|f
us|uns|f
is|ist|v
are|sind|v
was|war|v
were|waren|v
has|hat|v
had|hatte|v
did|tat, machte|v
said|sagte|v
been|gewesen|v
very|sehr|a
here|hier|a
where|wo|f
why|warum|f
yes|ja|f
thing|Ding, Sache|n
man|Mann|n
woman|Frau|n
child|Kind|n
world|Welt|n
life|Leben|n
hand|Hand|n
part|Teil|n
place|Ort, Platz|n
case|Fall|n
week|Woche|n
company|Firma|n
system|System|n
program|Programm|n
question|Frage|n
government|Regierung|n
number|Zahl, Nummer|n
night|Nacht|n
point|Punkt|n
home|Zuhause|n
water|Wasser|n
room|Zimmer, Raum|n
mother|Mutter|n
area|Gebiet, Bereich|n
money|Geld|n
story|Geschichte (Erzählung)|n
fact|Tatsache|n
month|Monat|n
lot|Menge|n
right|richtig, rechts|a
study|lernen, studieren|v
book|Buch|n
eye|Auge|n
job|Job, Arbeitsstelle|n
word|Wort|n
business|Geschäft|n
issue|Thema, Problem|n
side|Seite|n
kind|Art, Sorte|n
head|Kopf|n
house|Haus|n
service|Dienst, Service|n
friend|Freund, Freundin|n
father|Vater|n
power|Macht, Kraft|n
hour|Stunde|n
game|Spiel|n
line|Linie, Zeile|n
end|Ende|n
member|Mitglied|n
law|Gesetz|n
car|Auto|n
city|Stadt|n
community|Gemeinschaft|n
name|Name|n
president|Präsident|n
team|Team, Mannschaft|n
minute|Minute|n
idea|Idee|n
kid|Kind (umgangssprachlich)|n
body|Körper|n
information|Information|n
school|Schule|n
face|Gesicht|n
others|die anderen|f
level|Stufe, Niveau|n
office|Büro|n
door|Tür|n
health|Gesundheit|n
person|Person|n
art|Kunst|n
war|Krieg|n
history|Geschichte (Vergangenheit)|n
party|Party, Partei|n
result|Ergebnis|n
change|ändern|v
morning|Morgen, Vormittag|n
reason|Grund|n
research|Forschung|n
girl|Mädchen|n
guy|Typ, Kerl|n
moment|Moment|n
air|Luft|n
teacher|Lehrer, Lehrerin|n
force|Kraft|n
education|Bildung|n
find|finden|v
tell|erzählen|v
ask|fragen|v
seem|scheinen|v
feel|fühlen|v
try|versuchen|v
leave|verlassen|v
call|anrufen, rufen|v
need|brauchen|v
become|werden|v
put|legen, stellen|v
mean|bedeuten, meinen|v
keep|behalten|v
let|lassen|v
begin|beginnen|v
help|helfen|v
talk|reden|v
turn|drehen, abbiegen|v
start|anfangen|v
show|zeigen|v
hear|hören|v
play|spielen|v
run|rennen|v
move|bewegen, umziehen|v
live|leben, wohnen|v
believe|glauben|v
hold|halten|v
bring|bringen|v
happen|passieren|v
write|schreiben|v
provide|bereitstellen|v
sit|sitzen|v
stand|stehen|v
lose|verlieren|v
pay|bezahlen|v
meet|treffen|v
include|einschließen|v
continue|weitermachen|v
set|setzen|v
learn|lernen|v
lead|führen|v
understand|verstehen|v
watch|anschauen|v
follow|folgen|v
stop|aufhören, anhalten|v
create|erschaffen|v
speak|sprechen|v
read|lesen|v
allow|erlauben|v
add|hinzufügen|v
spend|ausgeben, verbringen|v
grow|wachsen|v
open|öffnen|v
walk|gehen, spazieren|v
win|gewinnen|v
offer|anbieten|v
remember|sich erinnern|v
love|lieben|v
consider|in Betracht ziehen|v
appear|erscheinen|v
buy|kaufen|v
wait|warten|v
serve|servieren|v
die|sterben|v
send|schicken|v
expect|erwarten|v
build|bauen|v
stay|bleiben|v
fall|fallen|v
cut|schneiden|v
reach|erreichen|v
kill|töten|v
remain|übrig bleiben|v
suggest|vorschlagen|v
raise|heben, erhöhen|v
pass|vorbeigehen, bestehen|v
sell|verkaufen|v
require|erfordern|v
report|berichten|v
decide|entscheiden|v
pull|ziehen|v
went|ging|v
got|bekam|v
made|machte|v
came|kam|v
took|nahm|v
saw|sah|v
knew|wusste|v
thought|dachte|v
told|erzählte|v
found|fand|v
gave|gab|v
felt|fühlte|v
kept|behielt|v
began|begann|v
brought|brachte|v
heard|hörte|v
great|großartig|a
little|klein, wenig|a
old|alt|a
big|groß|a
high|hoch|a
different|verschieden|a
small|klein|a
large|groß (umfangreich)|a
next|nächste|a
early|früh|a
young|jung|a
important|wichtig|a
few|wenige|f
public|öffentlich|a
bad|schlecht|a
same|gleich, derselbe|a
able|fähig|a
last|letzte|a
long|lang|a
own|eigene|a
sure|sicher|a
free|frei, kostenlos|a
better|besser|a
best|am besten|a
true|wahr|a
whole|ganz, gesamt|a
real|echt|a
full|voll|a
special|besonders|a
easy|einfach, leicht|a
clear|klar|a
recent|kürzlich|a
certain|bestimmt|a
personal|persönlich|a
red|rot|a
difficult|schwierig|a
available|verfügbar|a
likely|wahrscheinlich|a
short|kurz|a
single|einzeln|a
current|aktuell|a
wrong|falsch|a
private|privat|a
past|vergangen|a
foreign|fremd, ausländisch|a
fine|in Ordnung|a
common|häufig, gemeinsam|a
poor|arm|a
natural|natürlich|a
similar|ähnlich|a
hot|heiß|a
dead|tot|a
central|zentral|a
happy|glücklich|a
serious|ernst|a
ready|bereit, fertig|a
simple|schlicht|a
physical|körperlich|a
general|allgemein|a
blue|blau|a
dark|dunkel|a
various|verschiedene|a
entire|vollständig|a
close|nah|a
cold|kalt|a
final|endgültig|a
main|Haupt-|a
green|grün|a
nice|nett, schön|a
huge|riesig|a
popular|beliebt|a
beautiful|wunderschön|a
black|schwarz|a
white|weiß|a
strong|stark|a
human|menschlich|a
local|örtlich|a
late|spät|a
hard|hart, schwer|a
possible|möglich|a
low|niedrig|a
social|sozial|a
still|noch, immer noch|a
never|nie|a
always|immer|a
often|oft|a
really|wirklich|a
too|auch, zu|a
again|wieder|a
away|weg|a
around|herum|f
however|jedoch|f
almost|fast|a
enough|genug|a
far|weit|a
quite|ziemlich|a
probably|vermutlich|a
sometimes|manchmal|a
together|zusammen|a
maybe|vielleicht|a
already|schon, bereits|a
actually|eigentlich|a
yet|noch (nicht)|a
less|weniger|f
perhaps|eventuell|a
soon|bald|a
today|heute|a
tonight|heute Abend|a
tomorrow|morgen|a
yesterday|gestern|a
ago|vor (zeitlich)|a
later|später|a
else|sonst|a
once|einmal|a
ever|jemals|a
usually|normalerweise|a
especially|besonders, vor allem|a
finally|endlich|a
three|drei|f
four|vier|f
five|fünf|f
six|sechs|f
seven|sieben|f
eight|acht|f
nine|neun|f
ten|zehn|f
twenty|zwanzig|f
hundred|hundert|f
thousand|tausend|f
million|Million|f
second|zweite|f
third|dritte|f
half|halb|f
those|jene|f
each|jeder (einzeln)|f
every|jeder, jede, jedes|f
many|viele|f
much|viel|f
more|mehr|f
such|solch|f
both|beide|f
another|noch ein|f
something|etwas|f
nothing|nichts|f
anything|irgendetwas|f
everything|alles (jedes Ding)|f
someone|jemand|f
everyone|jeder (alle Leute)|f
anyone|irgendjemand|f
nobody|niemand|f
himself|sich selbst (er)|f
herself|sich selbst (sie)|f
myself|mich selbst|f
yourself|dich selbst|f
themselves|sich selbst (sie, Mehrzahl)|f
itself|sich selbst (es)|f
whose|wessen|f
whether|ob|f
while|während (Zeit)|f
although|obwohl|f
since|seit|f
until|bis|f
through|durch|f
during|während (+ Nomen)|f
without|ohne|f
before|vor, bevor|f
under|unter|f
between|zwischen|f
against|gegen|f
among|unter (mehreren)|f
within|innerhalb|f
along|entlang|f
across|quer über|f
behind|hinter|f
toward|in Richtung|f
above|oberhalb|f
below|unterhalb|f
near|in der Nähe|f
off|ab, aus|f
down|runter, unten|f
inside|drinnen|f
outside|draußen|f
should|sollte|f
must|müssen|f
may|dürfen|f
might|könnte vielleicht|f
cannot|kann nicht|f
am|bin|v
being|seiend|v
does|tut, macht|v
doing|tuend|v
going|gehend|v
says|sagt|v
oh|oh|f
hello|hallo|f
hi|hi|f
goodbye|auf Wiedersehen|f
please|bitte|f
thank|danken|v
thanks|danke|f
sorry|Entschuldigung|a
okay|okay|a
family|Familie|n
student|Schüler, Student|n
group|Gruppe|n
country|Land|n
problem|Problem|n
state|Staat, Zustand|n
food|Essen|n
music|Musik|n
language|Sprache|n
movie|Film|n
picture|Bild|n
phone|Telefon, Handy|n
computer|Computer|n
table|Tisch|n
bed|Bett|n
kitchen|Küche|n
dinner|Abendessen|n
lunch|Mittagessen|n
breakfast|Frühstück|n
fish|Fisch|n
meat|Fleisch|n
bread|Brot|n
tea|Tee|n
coffee|Kaffee|n
milk|Milch|n
fruit|Obst|n
dog|Hund|n
cat|Katze|n
animal|Tier|n
tree|Baum|n
sun|Sonne|n
weather|Wetter|n
street|Straße|n
road|Landstraße|n
town|Kleinstadt|n
park|Park|n
shop|Laden|n
store|Geschäft (Laden)|n
market|Markt|n
station|Bahnhof|n
train|Zug|n
bus|Bus|n
hospital|Krankenhaus|n
doctor|Arzt, Ärztin|n
police|Polizei|n
church|Kirche|n
class|Klasse, Kurs|n
lesson|Unterrichtsstunde|n
test|Test|n
paper|Papier|n
letter|Brief, Buchstabe|n
news|Nachrichten|n
song|Lied|n
film|Spielfilm|n
sport|Sport|n
ball|Ball|n
color|Farbe|n
age|Alter|n
weekend|Wochenende|n
holiday|Urlaub, Feiertag|n
trip|Ausflug|n
travel|reisen|v
visit|besuchen|v
cook|kochen|v
eat|essen|v
drink|trinken|v
sleep|schlafen|v
drive|fahren (Auto)|v
fly|fliegen|v
clean|sauber|a
wash|waschen|v
choose|auswählen|v
enjoy|genießen|v
hope|hoffen|v
wish|wünschen|v
agree|zustimmen|v
practice|üben|v
explain|erklären|v
answer|antworten|v
forget|vergessen|v
worry|sich Sorgen machen|v
miss|vermissen, verpassen|v
check|prüfen|v
share|teilen|v
plan|planen|v
fill|füllen|v
carry|tragen|v
break|brechen|v
born|geboren|a
mind|Verstand|n
heart|Herz|n
voice|Stimme|n
ear|Ohr|n
foot|Fuß|n
leg|Bein|n
arm|Arm|n
hair|Haare|n
mouth|Mund|n
brain|Gehirn|n
death|Tod|n
baby|Baby|n
boy|Junge|n
son|Sohn|n
daughter|Tochter|n
brother|Bruder|n
sister|Schwester|n
husband|Ehemann|n
wife|Ehefrau|n
parent|Elternteil|n
men|Männer|n
women|Frauen|n
children|Kinder|n
everybody|alle (Leute)|f
policy|Richtlinie|n
price|Preis|n
cost|Kosten|n
value|Wert|n
rate|Rate, Quote|n
interest|Interesse|n
experience|Erfahrung|n
effect|Wirkung|n
role|Rolle|n
type|Typ|n
form|Form, Formular|n
term|Begriff|n
process|Prozess|n
model|Modell|n
data|Daten|n
example|Beispiel|n
space|Weltraum, Platz|n
ground|Boden (draußen)|n
field|Feld|n
event|Ereignis|n
season|Jahreszeit|n
society|Gesellschaft|n
activity|Aktivität|n
court|Gericht (Justiz)|n
industry|Industrie|n
nature|Natur|n
quality|Qualität|n
action|Handlung|n
position|Position|n
building|Gebäude|n
security|Sicherheit (Schutz)|n
attention|Aufmerksamkeit|n
energy|Energie|n
rule|Regel|n
choice|Wahl|n
culture|Kultur|n
technology|Technologie|n
light|Licht|n
sound|Klang|n
plant|Pflanze|n
fire|Feuer|n
heat|Hitze|n
sea|Meer|n
river|Fluss|n
earth|Erde|n
sky|Himmel|n
star|Stern|n
wall|Wand|n
floor|Fußboden|n
window|Fenster|n
garden|Garten|n
box|Kiste|n
bag|Tasche|n
cup|Tasse|n
glass|Glas|n
clothes|Kleidung|n
key|Schlüssel|n
birthday|Geburtstag|n
evening|Abend|n
future|Zukunft|n
opinion|Meinung|n
conversation|Gespräch|n
restaurant|Restaurant|n
fresh|frisch|a
hungry|hungrig|a
delicious|lecker|a
memory|Gedächtnis, Erinnerung|n
network|Netzwerk|n
tool|Werkzeug|n
fun|Spaß|n
course|Kurs; Gang (Essen)|n
meal|Mahlzeit|n
became|wurde|v
stood|stand|v
held|hielt|v
meant|meinte, bedeutete|v
met|traf|v
ran|rannte|v
paid|bezahlte|v
sat|saß|v
wrote|schrieb|v
bought|kaufte|v
sent|schickte|v
lost|verlor|v
ate|aß|v
spoke|sprach|v
hit|schlagen, treffen|v
wear|tragen (Kleidung)|v
join|beitreten, mitmachen|v
receive|erhalten|v
return|zurückkehren|v
describe|beschreiben|v
develop|entwickeln|v
produce|produzieren|v
improve|verbessern|v
increase|steigern|v
reduce|verringern|v
prepare|vorbereiten|v
protect|schützen|v
save|retten, sparen|v
mention|erwähnen|v
notice|bemerken|v
pick|aussuchen, pflücken|v
push|drücken, schieben|v
drop|fallen lassen|v
fight|kämpfen|v
hang|hängen|v
hate|hassen|v
hurt|verletzen, wehtun|v
imagine|sich vorstellen|v
introduce|vorstellen (jemanden)|v
laugh|lachen|v
lie|lügen, liegen|v
listen|zuhören|v
marry|heiraten|v
order|bestellen|v
prefer|bevorzugen|v
promise|versprechen|v
rest|sich ausruhen|v
ride|reiten, fahren (Rad)|v
rise|steigen|v
shake|schütteln|v
smile|lächeln|v
solve|lösen|v
teach|unterrichten|v
throw|werfen|v
touch|berühren|v
trust|vertrauen|v
wonder|sich fragen|v
cry|weinen|v
cover|bedecken|v
cross|überqueren|v
depend|abhängen|v
destroy|zerstören|v
discover|entdecken|v
discuss|besprechen|v
enter|betreten|v
exist|existieren|v
fail|scheitern|v
fix|reparieren|v
guess|raten|v
hide|verstecken|v
jump|springen|v
mix|mischen|v
prove|beweisen|v
recognize|erkennen|v
refuse|ablehnen|v
relax|entspannen|v
repeat|wiederholen|v
search|suchen|v
suppose|annehmen, vermuten|v
support|unterstützen|v
warn|warnen|v
apply|sich bewerben, anwenden|v
argue|streiten, argumentieren|v
arrive|ankommen|v
avoid|vermeiden|v
compare|vergleichen|v
complete|abschließen|v
contain|enthalten|v
control|kontrollieren|v
express|ausdrücken|v
finish|beenden|v
focus|sich konzentrieren|v
involve|beteiligen|v
manage|schaffen, leiten|v
matter|wichtig sein|v
measure|messen|v
perform|aufführen|v
prevent|verhindern|v
realize|erkennen, merken|v
release|freilassen|v
remove|entfernen|v
respond|reagieren|v
spread|verbreiten|v
treat|behandeln|v
accept|akzeptieren|v
celebrate|feiern|v
taste|schmecken|v
smell|riechen|v
account|Konto|n
address|Adresse|n
advice|Rat, Ratschlag|n
apartment|Wohnung|n
article|Artikel|n
artist|Künstler|n
bank|Bank (Geld)|n
beach|Strand|n
bill|Rechnung|n
bit|Stückchen|n
board|Brett, Tafel|n
boat|Boot|n
bottom|Boden (unten)|n
boss|Chef, Chefin|n
bridge|Brücke|n
card|Karte|n
care|Sorge, Pflege|n
career|Karriere|n
cause|Ursache|n
center|Zentrum|n
chance|Chance|n
character|Figur, Charakter|n
college|Hochschule|n
corner|Ecke|n
couple|Paar|n
crime|Verbrechen|n
customer|Kunde, Kundin|n
date|Datum, Verabredung|n
deal|Abmachung|n
decision|Entscheidung|n
detail|Einzelheit|n
difference|Unterschied|n
direction|Richtung|n
dream|Traum|n
economy|Wirtschaft|n
exercise|Übung, Sport|n
fear|Angst|n
feeling|Gefühl|n
finger|Finger|n
flower|Blume|n
goal|Ziel|n
hotel|Hotel|n
image|Bild (Abbild)|n
knowledge|Wissen|n
lady|Dame|n
land|Land (Boden)|n
leader|Anführer|n
list|Liste|n
machine|Maschine|n
manager|Manager, Leiter|n
map|Landkarte|n
meaning|Bedeutung|n
meeting|Treffen|n
message|Nachricht|n
middle|Mitte|n
mistake|Fehler|n
neighbor|Nachbar, Nachbarin|n
note|Notiz|n
page|Seite (Buch)|n
pain|Schmerz|n
pair|Paar (zwei Stück)|n
partner|Partner|n
peace|Frieden|n
piece|Stück|n
player|Spieler|n
project|Projekt|n
radio|Radio|n
relationship|Beziehung|n
science|Wissenschaft|n
screen|Bildschirm|n
sense|Sinn|n
ship|Schiff|n
shoulder|Schulter|n
sign|Schild, Zeichen|n
size|Größe|n
skill|Fähigkeit|n
skin|Haut|n
solution|Lösung|n
speech|Rede|n
step|Schritt|n
stone|Stein|n
style|Stil|n
subject|Fach, Thema|n
success|Erfolg|n
summer|Sommer|n
task|Aufgabe|n
television|Fernsehen|n
ticket|Fahrkarte, Ticket|n
top|Spitze|n
training|Training|n
trouble|Ärger|n
truth|Wahrheit|n
university|Universität|n
vacation|Ferien|n
view|Aussicht, Ansicht|n
village|Dorf|n
weight|Gewicht|n
wind|Wind|n
winter|Winter|n
wood|Holz|n
worker|Arbeiter|n
writer|Schriftsteller|n
spring|Frühling|n
Saturday|Samstag|n
afraid|ängstlich|a
alive|lebendig|a
alone|allein|a
angry|wütend|a
brown|braun|a
busy|beschäftigt|a
careful|vorsichtig|a
cheap|billig|a
comfortable|bequem|a
dangerous|gefährlich|a
dear|lieb|a
deep|tief|a
dry|trocken|a
empty|leer|a
excellent|ausgezeichnet|a
expensive|teuer|a
fair|fair, gerecht|a
famous|berühmt|a
fast|schnell (Tempo)|a
favorite|Lieblings-|a
friendly|freundlich|a
funny|lustig|a
glad|froh|a
heavy|schwer (Gewicht)|a
healthy|gesund|a
interesting|interessant|a
loud|laut|a
modern|modern|a
normal|normal|a
perfect|perfekt|a
polite|höflich|a
pretty|hübsch|a
quick|rasch|a
quiet|leise, ruhig|a
rich|reich|a
safe|sicher (geschützt)|a
sad|traurig|a
sick|krank|a
slow|langsam|a
soft|weich|a
strange|seltsam|a
sweet|süß|a
tall|groß (Körper)|a
terrible|schrecklich|a
tired|müde|a
warm|warm|a
weak|schwach|a
wild|wild|a
wonderful|wundervoll|a
worse|schlechter|a
worst|am schlechtesten|a
yellow|gelb|a
orange|orange|a
ahead|voraus|a
anyway|sowieso|a
certainly|sicherlich|a
clearly|eindeutig|a
completely|völlig|a
directly|direkt|a
easily|mühelos|a
exactly|genau|a
forward|vorwärts|a
hardly|kaum|a
immediately|sofort|a
indeed|in der Tat|a
instead|stattdessen|a
mostly|meistens|a
nearly|beinahe|a
otherwise|ansonsten|a
quickly|schnell (zügig)|a
rather|eher, lieber|a
recently|neulich|a
simply|einfach (nur)|a
slowly|langsam (Art und Weise)|a
somewhere|irgendwo|a
suddenly|plötzlich|a
therefore|deshalb|a
twice|zweimal|a
everywhere|überall|a
anywhere|irgendwo (beliebig)|a
abroad|im Ausland|a
whom|wem, wen|f
whatever|was auch immer|f
either|einer von beiden|f
neither|keiner von beiden|f
nor|noch (weder … noch)|f
despite|trotz|f
beyond|jenseits|f
except|außer|f
onto|auf … hinauf|f
plus|plus|f
shall|sollen (Vorschlag)|f
per|pro|f
eleven|elf|f
twelve|zwölf|f
thirty|dreißig|f
fifty|fünfzig|f
though|trotzdem|f
mine|meins|f
yours|deins|f
ours|unseres|f
theirs|ihres|f
hers|ihres (von ihr)|f
everyday|alltäglich|a
`;

export type ShelfKey = "f" | "n" | "v" | "a";

export interface Word {
  en: string;
  de: string;
  shelf: ShelfKey;
  rank: number;
}

function parse(raw: string): { en: string; de: string; shelf: string }[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [en, de, shelf] = line.split("|");
      return { en, de, shelf };
    });
}

export const WORDS: Word[] = parse(RAW).map((w, i) => ({ en: w.en, de: w.de, shelf: w.shelf as ShelfKey, rank: i + 1 }));

export const WORD_INDEX: Map<string, Word> = new Map(WORDS.map((w) => [w.en, w]));
