/**
 * Hilfe beim Assoziieren auf Spanisch und Französisch: Fehlt beim Sammeln ein Wort, tippen
 * Lernende es auf Deutsch, und die Küche schlägt die Zutat in der Kochsprache vor.
 *
 * Häufige Inhaltswörter (Nomen, Verben, Adjektive und einige Verbindungswörter), ausgewählt
 * nach den Themen der Gerichte: Familie und Zuhause, Essen, Gefühle, Freundschaft, Schule und
 * Mut, Gesellschaft und Demokratie, Zeit und Alltag. Spanisch nach europäischem Gebrauch.
 * Nomen ohne Artikel, Adjektive in der Grundform, Verben im Infinitiv.
 *
 * Format pro Zeile: deutsch | español | français – Alternativen mit Komma.
 */
const RAW = `
# Menschen und Familie
familie|familia|famille
mutter, mama|madre, mamá|mère, maman
vater, papa|padre, papá|père, papa
eltern|padres|parents
bruder|hermano|frère
schwester|hermana|sœur
geschwister|hermanos|frères et sœurs
kind|niño, niña|enfant
kinder|niños|enfants
baby|bebé|bébé
sohn|hijo|fils
tochter|hija|fille
oma, großmutter|abuela|grand-mère
opa, großvater|abuelo|grand-père
großeltern|abuelos|grands-parents
onkel|tío|oncle
tante|tía|tante
cousin, cousine|primo, prima|cousin, cousine
freund|amigo, novio|ami, copain
freundin|amiga, novia|amie, copine
freunde|amigos|amis
nachbar, nachbarin|vecino, vecina|voisin, voisine
mensch|persona, ser humano|personne, être humain
menschen, leute|gente, personas|gens, personnes
mann|hombre|homme
frau|mujer|femme
junge|chico|garçon
mädchen|chica|fille
gruppe|grupo|groupe
klasse|clase|classe
lehrer, lehrerin|profesor, profesora|professeur
schüler, schülerin|alumno, alumna|élève
gast|invitado|invité
fremder|desconocido|inconnu
held, heldin|héroe, heroína|héros, héroïne
bürger, bürgerin|ciudadano, ciudadana|citoyen, citoyenne
volk|pueblo|peuple
gesellschaft|sociedad|société
gemeinschaft|comunidad|communauté

# Zuhause und Küche
zuhause, heim|hogar, casa|maison, chez-soi
haus|casa|maison
wohnung|piso|appartement
zimmer|habitación|chambre, pièce
küche|cocina|cuisine
bett|cama|lit
tür|puerta|porte
fenster|ventana|fenêtre
tisch|mesa|table
stuhl|silla|chaise
sofa|sofá|canapé
garten|jardín|jardin
dach|tejado|toit
wand|pared|mur
schlüssel|llave|clé
licht|luz|lumière
lampe|lámpara|lampe
feuer|fuego|feu
topf|olla|casserole, marmite
pfanne|sartén|poêle
teller|plato|assiette
löffel|cuchara|cuillère
messer|cuchillo|couteau
gabel|tenedor|fourchette
glas|vaso|verre
tasse|taza|tasse
wärme|calor|chaleur
geborgenheit|calidez, protección|chaleur, sécurité
gemütlich|acogedor|douillet, chaleureux

# Essen
essen|comer, comida|manger, repas
trinken|beber|boire
kochen|cocinar|cuisiner
gericht|plato, tribunal|plat, tribunal
gerichte|platos, tribunales|plats, tribunaux
rezept|receta|recette
zutat|ingrediente|ingrédient
frühstück|desayuno|petit-déjeuner
mittagessen|comida, almuerzo|déjeuner
abendessen|cena|dîner
brot|pan|pain
suppe|sopa|soupe
fleisch|carne|viande
fisch|pescado|poisson
huhn, hähnchen|pollo|poulet
reis|arroz|riz
nudeln|pasta|pâtes
kartoffel|patata|pomme de terre
gemüse|verduras|légumes
obst|fruta|fruits
apfel|manzana|pomme
tomate|tomate|tomate
zwiebel|cebolla|oignon
knoblauch|ajo|ail
pilz|champiñón, seta|champignon
käse|queso|fromage
ei|huevo|œuf
milch|leche|lait
butter|mantequilla|beurre
zucker|azúcar|sucre
salz|sal|sel
pfeffer|pimienta|poivre
öl|aceite|huile
wasser|agua|eau
kaffee|café|café
tee|té|thé
saft|zumo|jus
schokolade|chocolate|chocolat
kuchen|tarta, pastel|gâteau
geruch|olor|odeur
duft|aroma|parfum, odeur
geschmack|sabor|goût
lecker|rico, delicioso|délicieux, bon
süß|dulce|sucré, doux
salzig|salado|salé
scharf|picante|épicé
bitter|amargo|amer
warm|cálido, caliente|chaud
heiß|caliente|brûlant, très chaud
kalt|frío|froid
hunger|hambre|faim
durst|sed|soif

# Feste und Zeit
fest, party|fiesta|fête
feiern|celebrar|fêter
geburtstag|cumpleaños|anniversaire
weihnachten|navidad|noël
geschenk|regalo|cadeau
überraschung|sorpresa|surprise
sonntag|domingo|dimanche
dienstag|martes|mardi
wochenende|fin de semana|week-end
morgen|mañana|matin, demain
abend|tarde, noche|soir
nacht|noche|nuit
tag|día|jour
woche|semana|semaine
jahr|año|an, année
zeit|tiempo|temps
moment, augenblick|momento|moment
erinnerung|recuerdo|souvenir
kindheit|infancia|enfance
vergangenheit|pasado|passé
zukunft|futuro|avenir
heute|hoy|aujourd’hui
gestern|ayer|hier
immer|siempre|toujours
nie|nunca|jamais
manchmal|a veces|parfois
früher|antes|avant, autrefois
jetzt|ahora|maintenant
bald|pronto|bientôt
später|más tarde|plus tard
anfang|principio, comienzo|début
ende|final, fin|fin

# Gefühle
liebe|amor|amour
lieben|amar, querer|aimer
glück|felicidad, suerte|bonheur, chance
glücklich|feliz|heureux
froh|contento|content
traurig|triste|triste
trauer|tristeza, duelo|tristesse, deuil
angst|miedo|peur
furcht|temor|crainte
mut|valentía, coraje|courage
mutig|valiente|courageux
tapfer|valiente|brave
stolz|orgullo, orgulloso|fierté, fier
scham|vergüenza|honte
schuld|culpa|faute, culpabilité
wut|rabia|colère
wütend|enfadado|en colère
sorge|preocupación|inquiétude, souci
einsam|solo|seul
einsamkeit|soledad|solitude
allein|solo|seul
zusammen, gemeinsam|juntos|ensemble
nähe|cercanía|proximité
vermissen|echar de menos|manquer
sehnsucht|nostalgia, añoranza|nostalgie
heimweh|nostalgia, morriña|mal du pays
hoffnung|esperanza|espoir
hoffen|esperar|espérer
vertrauen|confianza, confiar|confiance, faire confiance
trost|consuelo|réconfort
trösten|consolar|consoler
umarmung|abrazo|câlin
umarmen|abrazar|prendre dans ses bras
kuss|beso|bisou
lächeln|sonrisa, sonreír|sourire
lachen|reír, risa|rire
weinen|llorar|pleurer
träne|lágrima|larme
gefühl|sentimiento, sensación|sentiment
gefühle|sentimientos|sentiments
gedanke|pensamiento|pensée
traum|sueño|rêve
träumen|soñar|rêver
schlaf|sueño|sommeil
ruhe|calma, tranquilidad|calme
ruhig|tranquilo|calme
still|callado|silencieux
laut|ruidoso|bruyant
nervös|nervioso|nerveux
unsicher|inseguro|incertain
sicher|seguro|sûr
sicherheit|seguridad|sécurité
geduld|paciencia|patience
neid|envidia|jalousie
eifersucht|celos|jalousie
überrascht|sorprendido|surpris

# Körper
herz|corazón|cœur
seele|alma|âme
kopf|cabeza|tête
hand|mano|main
hände|manos|mains
auge|ojo|œil
augen|ojos|yeux
stimme|voz, voto|voix
körper|cuerpo|corps
bauch|barriga, tripa|ventre
krank|enfermo|malade
gesund|sano|en bonne santé

# Freundschaft und Miteinander
freundschaft|amistad|amitié
treu|fiel|fidèle
loyal|leal|loyal
ehrlich|sincero, honesto|honnête, sincère
respekt|respeto|respect
respektieren|respetar|respecter
streit|pelea, discusión|dispute
streiten|discutir, pelearse|se disputer
verzeihen, vergeben|perdonar|pardonner
entschuldigung|disculpa, perdón|excuse, pardon
versöhnen|reconciliarse|se réconcilier
versprechen|promesa, prometer|promesse, promettre
geheimnis|secreto|secret
teilen|compartir|partager
helfen|ayudar|aider
hilfe|ayuda|aide
zuhören|escuchar|écouter
hören|oír|entendre
sehen|ver|voir
schauen|mirar|regarder
sprechen, reden|hablar|parler
sagen|decir|dire
erzählen|contar|raconter
schreiben|escribir|écrire
lesen|leer|lire
fragen|preguntar|demander
frage|pregunta|question
antwort|respuesta|réponse
antworten|responder|répondre
brief|carta|lettre
nachricht|mensaje|message
handy|móvil|portable
telefon|teléfono|téléphone
anrufen|llamar|appeler
foto|foto|photo
video|vídeo|vidéo
filmen|grabar|filmer
spiel|juego|jeu
spielen|jugar|jouer
witz|chiste|blague
spaß|diversión|amusement
musik|música|musique
lied|canción|chanson
singen|cantar|chanter
tanzen|bailar|danser
besuchen|visitar|rendre visite
einladen|invitar|inviter
treffen|quedar, encontrarse|retrouver, rencontrer
danken|agradecer|remercier
danke|gracias|merci
abschied|despedida|adieux
wiedersehen|reencuentro|retrouvailles
ankunft|llegada|arrivée
umziehen|mudarse|déménager
reise|viaje|voyage
reisen|viajar|voyager
ferne|lejanía|lointain
entfernung|distancia|distance

# Schule und Mut
schule|colegio, escuela|école
pause|recreo|récré, récréation
unterricht|clase|cours
hausaufgaben|deberes|devoirs
prüfung|examen|examen
mitschüler|compañero de clase|camarade de classe
mobbing|acoso escolar|harcèlement
auslachen|reírse de|se moquer de
beleidigen|insultar|insulter
schlagen|pegar|frapper
schützen|proteger|protéger
schutz|protección|protection
verteidigen|defender|défendre
eingreifen|intervenir|intervenir
widersprechen|contradecir|contredire
trauen, wagen|atreverse|oser
risiko|riesgo|risque
gefahr|peligro|danger
entscheiden|decidir|décider
entscheidung|decisión|décision
wahrheit|verdad|vérité
lüge|mentira|mensonge
lügen|mentir|mentir
schweigen|callar|se taire
schreien|gritar|crier
flüstern|susurrar|chuchoter
aufgeben|rendirse|abandonner
versuchen|intentar|essayer
kämpfen|luchar|lutter, se battre
wehren|defenderse|se défendre
stark|fuerte|fort
schwach|débil|faible
gerecht|justo|juste
ungerecht|injusto|injuste

# Gesellschaft und Demokratie
demokratie|democracia|démocratie
freiheit|libertad|liberté
frei|libre|libre
gerechtigkeit|justicia|justice
gleich|igual|égal
gleichheit|igualdad|égalité
würde|dignidad|dignité
menschenrechte|derechos humanos|droits de l’homme
recht|derecho|droit
rechte|derechos|droits
gesetz|ley|loi
regel|regla|règle
regeln|reglas|règles
verfassung|constitución|constitution
grundgesetz|ley fundamental|loi fondamentale
staat|estado|état
regierung|gobierno|gouvernement
macht|poder|pouvoir
mächtig|poderoso|puissant
politik|política|politique
politiker, politikerin|político, política|homme politique, femme politique
partei|partido|parti
parlament|parlamento|parlement
präsident, präsidentin|presidente, presidenta|président, présidente
minister, ministerin|ministro, ministra|ministre
ministerium|ministerio|ministère
richter, richterin|juez, jueza|juge
urteil|sentencia|jugement
unabhängig|independiente|indépendant
gewaltenteilung|separación de poderes|séparation des pouvoirs
wahl|elección|élection, choix
wahlen|elecciones|élections
wählen|votar, elegir|voter, choisir
abstimmung|votación|vote
mehrheit|mayoría|majorité
minderheit|minoría|minorité
minderheiten|minorías|minorités
presse|prensa|presse
pressefreiheit|libertad de prensa|liberté de la presse
zeitung|periódico|journal
journalist, journalistin|periodista|journaliste
nachrichten|noticias|informations, actualités
fernsehen|televisión|télévision
sender|canal|chaîne
meinung|opinión|opinion
meinungsfreiheit|libertad de expresión|liberté d’expression
versammlung|reunión, asamblea|réunion, assemblée
versammlungsfreiheit|libertad de reunión|liberté de réunion
demonstration|manifestación|manifestation
protest|protesta|protestation
streik|huelga|grève
diktatur|dictadura|dictature
diktator|dictador|dictateur
zensur|censura|censure
polizei|policía|police
gefängnis|cárcel|prison
kontrolle|control|contrôle
kontrollieren|controlar|contrôler
überwachung|vigilancia|surveillance
erlaubnis|permiso|autorisation
verbot|prohibición|interdiction
verboten|prohibido|interdit
erlauben|permitir|permettre
verbieten|prohibir|interdire
unterdrücken|oprimir|opprimer
vielfalt|diversidad|diversité
toleranz|tolerancia|tolérance
frieden|paz|paix
krieg|guerra|guerre
grenze|frontera|frontière
flucht|huida|fuite
flüchtling|refugiado|réfugié
verantwortung|responsabilidad|responsabilité
pflicht|deber|devoir
solidarität|solidaridad|solidarité
zusammenhalt|unión|cohésion
aufbauen|construir|construire
wiederaufbauen|reconstruir|reconstruire

# Arbeit und Alltag
arbeit|trabajo|travail
arbeiten|trabajar|travailler
beruf|profesión|métier
krankenhaus|hospital|hôpital
pflegekraft, krankenpfleger, krankenschwester|enfermero, enfermera|infirmier, infirmière
pflegen|cuidar|soigner
arzt, ärztin|médico, médica|médecin
patient, patientin|paciente|patient, patiente
geld|dinero|argent
geschäft, laden|tienda|magasin
markt|mercado|marché
kaufen|comprar|acheter
verkaufen|vender|vendre
bus|autobús|bus
zug|tren|train
auto|coche|voiture
fahrrad|bicicleta|vélo
flugzeug|avión|avion
bahnhof|estación|gare
koffer|maleta|valise
straße|calle|rue
weg|camino|chemin
stadt|ciudad|ville
dorf|pueblo|village
land|país|pays
heimat|tierra natal|pays natal
welt|mundo|monde
ausland|extranjero|étranger
fremd|extranjero, extraño|étranger
sprache|idioma, lengua|langue
wort|palabra|mot
satz|frase|phrase
geschichte|historia|histoire
buch|libro|livre

# Natur
meer|mar|mer
ozean|océano|océan
fluss|río|rivière, fleuve
berg|montaña|montagne
wald|bosque|forêt
baum|árbol|arbre
blume|flor|fleur
sonne|sol|soleil
regen|lluvia|pluie
schnee|nieve|neige
wind|viento|vent
himmel|cielo|ciel
stern|estrella|étoile
mond|luna|lune
natur|naturaleza|nature
hund|perro|chien
katze|gato|chat
vogel|pájaro|oiseau

# Tun und Denken
leben|vivir, vida|vivre, vie
sterben|morir|mourir
tod|muerte|mort
wohnen|vivir|habiter
kommen|venir|venir
gehen|ir|aller
laufen|correr|courir
bleiben|quedarse|rester
warten|esperar|attendre
geben|dar|donner
nehmen|tomar, coger|prendre
bekommen|recibir|recevoir
finden|encontrar|trouver
suchen|buscar|chercher
verlieren|perder|perdre
gewinnen|ganar|gagner
öffnen|abrir|ouvrir
schließen|cerrar|fermer
tragen|llevar|porter
halten|sostener|tenir
fallen|caer|tomber
beginnen|empezar|commencer
aufhören|parar, dejar|arrêter
schaffen|lograr, conseguir|réussir
zeigen|mostrar|montrer
lernen|aprender|apprendre
verstehen|entender, comprender|comprendre
erklären|explicar|expliquer
wissen|saber|savoir
kennen|conocer|connaître
denken|pensar|penser
glauben|creer|croire
fühlen|sentir|sentir, ressentir
erinnern|recordar|se souvenir
vergessen|olvidar|oublier
wollen|querer|vouloir
können|poder|pouvoir
müssen|tener que|devoir
brauchen|necesitar|avoir besoin
ändern|cambiar|changer
veränderung|cambio|changement
kümmern|cuidar|s’occuper

# Wie-Wörter
gut|bueno|bon
schlecht|malo|mauvais
schön|bonito, bello|beau
hässlich|feo|laid
groß|grande|grand
klein|pequeño|petit
alt|viejo|vieux
jung|joven|jeune
neu|nuevo|nouveau
lang|largo|long
kurz|corto|court
schnell|rápido|rapide
langsam|lento|lent
leicht|fácil, ligero|facile, léger
schwer|difícil, pesado|difficile, lourd
schwierig|difícil|difficile
einfach|fácil, sencillo|simple, facile
wichtig|importante|important
richtig|correcto|juste, correct
falsch|falso, incorrecto|faux
wahr|verdadero|vrai
voll|lleno|plein
leer|vacío|vide
hell|claro|clair
dunkel|oscuro|sombre
weich|suave|doux
hart|duro|dur
nett, freundlich|amable|gentil, aimable
böse|malo|méchant
klug|listo, inteligente|intelligent
müde|cansado|fatigué
offen|abierto|ouvert
anders|diferente|différent
bekannt|conocido|connu
besonders|especial|spécial
gewöhnlich|normal, corriente|ordinaire

# Kleine Verbindungen
und|y|et
oder|o|ou
aber|pero|mais
weil|porque|parce que
wenn|si, cuando|si, quand
obwohl|aunque|bien que
deshalb|por eso|c’est pourquoi
auch|también|aussi
sehr|muy|très
vielleicht|quizás|peut-être
alle|todos|tous
jeder|cada uno|chacun
niemand|nadie|personne
etwas|algo|quelque chose
nichts|nada|rien
viel|mucho|beaucoup
wenig|poco|peu
mehr|más|plus
`;

export interface HelpWord {
  de: string;
  es: string;
  fr: string;
}

export const HELP_WORDS: HelpWord[] = RAW.split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => {
    const [de, es, fr] = line.split("|");
    return { de, es, fr };
  });
