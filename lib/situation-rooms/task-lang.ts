/**
 * Aufgabenstellungen in der Zielsprache: Projektauftrag und der Aufgabenpool jedes Raums
 * (Titel, Aufgabe, Tipp – Pool-Aufgaben haben nur die Aufgabe) auf Spanisch und Französisch.
 * Deutsch und Englisch stehen in rooms.ts.
 * Der Raum zeigt die Aufgaben in der gewählten Zielsprache; ein Knopf blendet sie auf Deutsch ein.
 */
import type { L, RoomId, RoomInfo, RoomTask } from "./rooms";
import type { TargetLang } from "./vocab";

type ES_FR = { es: string; fr: string };
type TaskES_FR = { title?: ES_FR; body: ES_FR; hint?: ES_FR };

const T: Record<RoomId, { brief: ES_FR; tasks: Record<string, TaskES_FR> }> = {
  job: {
    brief: {
      es: "Descubre qué trabajo encaja de verdad contigo y convence en una entrevista de trabajo en español.",
      fr: "Découvre quel métier te correspond vraiment et convaincs lors d’un entretien d’embauche en français.",
    },
    tasks: {
      kompass: {
        title: { es: "Valores y fortalezas", fr: "Valeurs et points forts" },
        body: {
          es: "Escribe un texto breve sobre tres situaciones en las que estabas en tu elemento y disfrutaste de verdad lo que hacías.",
          fr: "Écris un court texte sur trois situations où tu étais dans ton élément et où tu as vraiment aimé ce que tu faisais.",
        },
        hint: {
          es: "Usa verbos para describir con más precisión lo que hiciste y adjetivos para dar vida a las situaciones.",
          fr: "Utilise des verbes pour décrire plus précisément ce que tu as fait, et des adjectifs pour donner vie aux situations.",
        },
      },
      anzeigen: {
        title: { es: "El tablón de empleo", fr: "Le mur des offres d’emploi" },
        body: {
          es: "Elige dos ofertas de trabajo que te parezcan geniales y resume lo que te gusta de ellas. Después compáralas con tu propio perfil de fortalezas.",
          fr: "Choisis deux offres d’emploi qui te plaisent et résume ce qui te plaît en elles. Compare-les ensuite avec ton propre profil de points forts.",
        },
        hint: {
          es: "Marca las palabras de un anuncio que te atraen. Son justo las palabras que necesitarás después en la entrevista.",
          fr: "Souligne les mots d’une annonce qui t’attirent. Ce sont exactement les mots dont tu auras besoin plus tard pendant l’entretien.",
        },
      },
      geschichte: {
        title: { es: "Currículum y carta de presentación", fr: "CV et lettre de motivation" },
        body: {
          es: "Cuenta en forma de relato corto dos experiencias que hayas vivido en relación con el mundo laboral.",
          fr: "Raconte sous forme de nouvelle deux expériences que tu as vécues en lien avec le monde du travail.",
        },
        hint: {
          es: "Convierte tu texto en un relato corto usando adjetivos que muestren lo que sentiste en esas situaciones.",
          fr: "Transforme ton texte en nouvelle en utilisant des adjectifs qui montrent ce que tu as ressenti dans ces situations.",
        },
      },
      interview: {
        title: { es: "La entrevista", fr: "L’entretien" },
        body: {
          es: "Haz una breve entrevista de trabajo con tu tutor para una profesión que elijas. Antes, anota una estrategia para convencer a tu tutor.",
          fr: "Mène un court entretien d’embauche avec ton tuteur pour un métier de ton choix. Note d’abord une stratégie pour convaincre ton tuteur.",
        },
        hint: {
          es: "Una estrategia incluye una estructura argumentativa. Piensa en argumentos que muestren claramente tus fortalezas y subrayen tu interés real por la profesión.",
          fr: "Une stratégie comprend une structure argumentative. Trouve des arguments qui mettent clairement en valeur tes points forts et soulignent ton véritable intérêt pour le métier.",
        },
      },
    },
  },
  frieden: {
    brief: {
      es: "El partido A quiere construir un centro de tenis cubierto, el partido B un nuevo campo de césped artificial y el partido C quiere crear instalaciones deportivas públicas en un parque.",
      fr: "Le parti A veut construire une halle de tennis, le parti B un nouveau terrain synthétique, et le parti C veut créer des équipements sportifs publics dans un parc.",
    },
    // Aufgabenpool (rooms.ts, FRIEDEN_POOL): nur die Aufgabe, ohne Titel und Tipp
    tasks: {
      "nennen-1": { body: { es: "Nombra tres conceptos que asocies con el tema «política».", fr: "Nomme trois notions que tu associes au thème « politique »." } },
      "nennen-2": { body: { es: "Nombra las medidas políticas que el Partido Lenguini quiere llevar a cabo.", fr: "Nomme les mesures politiques que le Parti Lenguini veut mettre en œuvre." } },
      "wiedergeben-1": { body: { es: "Abre el pleno municipal y explica con tus palabras cómo se reparten los escaños del pleno municipal de Lengione al comienzo de la legislatura.", fr: "Ouvre le conseil municipal et restitue la répartition des sièges au conseil municipal de Lengione au début de la mandature." } },
      "zusammenfassen-1": { body: { es: "Resume cómo se puede sacar adelante una medida política.", fr: "Résume comment une mesure politique peut être adoptée." } },
      "beschreiben-1": { body: { es: "Describe cómo votarían en este momento los habitantes del Casco Viejo y de Campos del Valle.", fr: "Décris comment voteraient en ce moment les habitants de la Vieille Ville et des Champs du Val." } },
      "darstellen-1": { body: { es: "Presenta qué defienden el Partido Leopardo y el Partido León.", fr: "Présente ce que défendent le Parti du Léopard et le Parti du Lion." } },
      "analysieren-1": { body: { es: "Teniendo en cuenta las mociones del Partido Lenguini, analiza en qué barrios es probable que mejore su resultado electoral.", fr: "En tenant compte des motions du Parti Lenguini, analyse dans quels quartiers il a de bonnes chances d’améliorer son résultat électoral." } },
      "erklaeren-1": { body: { es: "Explícale a un niño pequeño qué es una mayoría absoluta, con el ejemplo del pleno municipal de Lengione.", fr: "Explique à un petit enfant ce qu’est une majorité absolue, en prenant l’exemple du conseil municipal de Lengione." } },
      "vergleichen-1": { body: { es: "Compara las propuestas políticas de Lenguini con los programas del Partido León y del Partido Leopardo.", fr: "Compare les propositions politiques de Lenguini avec les programmes du Parti du Lion et du Parti du Léopard." } },
      "untersuchen-1": { body: { es: "Examina las mociones del Partido Lenguini en busca de bloques temáticos comunes y resúmelos de forma razonada.", fr: "Examine les motions du Parti Lenguini pour y repérer des thèmes communs et résume-les en justifiant." } },
      "einordnen-1": { body: { es: "Clasifica las mociones del Partido Lenguini en bloques temáticos y justifica tu clasificación.", fr: "Classe les motions du Parti Lenguini par thèmes et justifie ton classement." } },
      "begruenden-1": { body: { es: "¿Qué cambiarías del mobiliario del ayuntamiento de Lengione? Haz dos propuestas y justifícalas.", fr: "Que changerais-tu à l’aménagement de la mairie de Lengione ? Fais deux propositions et justifie-les." } },
      "beurteilen-1": { body: { es: "Valora cómo puede diferenciarse el Partido Lenguini del Partido León.", fr: "Juge comment le Parti Lenguini peut se démarquer du Parti du Lion." } },
      "bewerten-1": { body: { es: "Crea una propuesta política propia para el partido de Lenguini y evalúa de antemano sus posibilidades de éxito.", fr: "Imagine ta propre proposition politique pour le parti de Lenguini et évalue à l’avance ses chances de succès." } },
      "stellungNehmen-1": { body: { es: "Posiciónate de forma crítica sobre las mociones del Partido Lenguini. ¿Qué mociones difícilmente pueden llevarse a cabo con el presupuesto de 2 millones de euros?", fr: "Prends position de façon critique sur les motions du Parti Lenguini. Quelles motions peuvent difficilement être réalisées avec le budget de 2 millions d’euros ?" } },
      "eroertern-1": { body: { es: "Al principio, el Partido Lenguini está en desventaja. En un mapa mental, sopesa los argumentos a favor y en contra de su programa electoral.", fr: "Au début, le Parti Lenguini est en position de faiblesse. Dans une carte mentale, pèse le pour et le contre de son programme électoral." } },
      "diskutieren-1": { body: { es: "Debate las mociones que has elegido para el Partido Lenguini. Explica qué quieres conseguir en Lengione con el presupuesto de 2 millones de euros.", fr: "Débats des motions que tu as choisies pour le Parti Lenguini. Explique ce que tu veux accomplir à Lengione avec le budget de 2 millions d’euros." } },
      "entwerfen-1": { body: { es: "Esboza una moción propia para el Partido Lenguini. Justifica tu planteamiento y expón tu estrategia.", fr: "Conçois ta propre motion pour le Parti Lenguini. Justifie ta conception et expose ta stratégie." } },
      "entwickeln-1": { body: { es: "Desarrolla una estrategia para conseguir más votos para el Partido Lenguini en el distrito electoral de Campos del Valle. Redacta la estrategia que has desarrollado.", fr: "Développe une stratégie pour gagner plus de voix pour le Parti Lenguini dans la circonscription des Champs du Val. Rédige la stratégie que tu as développée." } },
      "gestalten-1": { body: { es: "Deja el pleno municipal y dedícate al ayuntamiento de Lengione. ¿Cómo se podría diseñar la sala para que se sientan interpelados todos los grupos de interés? Haz cambios de diseño y justifícalos.", fr: "Quitte le conseil municipal et occupe-toi de la mairie de Lengione. Comment pourrait-on aménager la salle pour qu’elle parle à tous les groupes d’intérêt ? Fais des modifications et justifie-les." } },
      "interpretieren-1": { body: { es: "Interpreta el resultado electoral tras la primera legislatura. ¿Qué contribuyó al éxito o al fracaso del Partido Lenguini? ¿Qué se podría cambiar en la segunda legislatura?", fr: "Interprète le résultat de l’élection après la première mandature. Qu’est-ce qui a contribué au succès ou à l’échec du Parti Lenguini ? Que pourrait-on changer pendant la deuxième mandature ?" } },
      "deuten-1": { body: { es: "Descifra el resultado electoral a partir del reparto de votos en un distrito electoral que elijas. Piensa en una moción que habría atraído más votantes en ese distrito.", fr: "Décrypte le résultat de l’élection à partir de la répartition des voix dans une circonscription de ton choix. Imagine une motion qui aurait attiré plus d’électeurs dans cette circonscription." } },
      "verallgemeinern-1": { body: { es: "Juega la segunda y la tercera legislatura. ¿Qué contribuyó al éxito en las tres fases?", fr: "Joue la deuxième et la troisième mandature. Qu’est-ce qui a contribué au succès dans les trois phases ?" } },
      "reflektieren-1": { body: { es: "Juega tres legislaturas. Después reflexiona sobre cómo ha evolucionado tu estrategia de la primera a la tercera fase.", fr: "Joue trois mandatures. Réfléchis ensuite à la façon dont ta stratégie a évolué de la première à la troisième phase." } },
      "problemloesen-1": { body: { es: "Se acaba de fundar el Partido Pantera y ha entrado en el pleno municipal de Lengione. Sigue un rumbo totalmente distinto al del Partido Lenguini. ¿Qué cambia ahora para sacar adelante medidas políticas?", fr: "Le Parti de la Panthère vient d’être fondé et a fait son entrée au conseil municipal de Lengione. Il suit une ligne totalement différente de celle du Parti Lenguini. Qu’est-ce qui change désormais pour faire adopter des mesures politiques ?" } },
    },
  },
  zukunft: {
    brief: {
      es: "Muy por encima de la ciudad hay una maqueta de la ciudad tal como es hoy: carbón, atascos, casi nada de verde. Construye en español una ciudad que funcione e inventa lo que todavía le falta.",
      fr: "Bien au-dessus de la ville se trouve une maquette de la ville telle qu’elle est aujourd’hui : du charbon, des embouteillages, presque pas de verdure. Construis en français une ville qui fonctionne – et invente ce qui lui manque encore.",
    },
    tasks: {
      muster: {
        title: { es: "Ideas de la gente", fr: "Les idées des habitants" },
        body: {
          es: "Reúne tres ideas con las que la gente haría más bonita la vida en tu propia ciudad. Escribe con ellas un texto breve.",
          fr: "Rassemble trois idées avec lesquelles les gens rendraient la vie plus belle dans ta propre ville. Écris un court texte à partir de celles-ci.",
        },
        hint: {
          es: "Ve de una idea pequeña que mañana ya funcione a una grande que cambie toda la ciudad.",
          fr: "Va d’une petite idée qui marcherait dès demain à une grande idée qui change toute la ville.",
        },
      },
      stadt: {
        title: { es: "La ciudad que funciona", fr: "La ville qui fonctionne" },
        body: {
          es: "Construye en la maqueta una ciudad en la que los seis indicadores estén en verde. Reconstrúyela cuando cambie el clima.",
          fr: "Construis dans la maquette une ville où les six indicateurs sont au vert. Transforme-la quand le climat change.",
        },
        hint: {
          es: "Céntrate en los factores que afectan a la convivencia y al bienestar de los habitantes de Lengione.",
          fr: "Concentre-toi sur les facteurs qui touchent la vie commune et le bien-être des habitants de Lengione.",
        },
      },
      erfindung: {
        title: { es: "El invento", fr: "L’invention" },
        body: {
          es: "Inventa algo genial que todavía no exista en la ciudad y que pueda resolver un problema real. Colócalo en la maqueta y convence al Ministerio de Investigación de tu idea en cinco frases.",
          fr: "Invente quelque chose de génial qui n’existe pas encore dans la ville et qui pourrait résoudre un vrai problème. Place-le dans la maquette et convaincs le ministère de la Recherche de ton idée en cinq phrases.",
        },
        hint: {
          es: "Crea algo nuevo combinando dos cosas que, a primera vista, no encajan nada bien.",
          fr: "Crée quelque chose de nouveau en combinant deux choses qui, à première vue, ne vont pas du tout ensemble.",
        },
      },
      tag2050: {
        title: { es: "Un día en el año 2050", fr: "Une journée en 2050" },
        body: {
          es: "Mira por el telescopio: describe en español un día de una persona de tu ciudad en el año 2050, desde que se despierta hasta la noche.",
          fr: "Regarde dans la longue-vue : décris en français une journée d’une personne de ta ville en 2050 – du réveil jusqu’au soir.",
        },
        hint: {
          es: "Muestra los inventos en la vida diaria en lugar de explicarlos: ¿qué oye, huele y ve la persona de camino al trabajo?",
          fr: "Montre les inventions dans la vie quotidienne au lieu de les expliquer : qu’est-ce que la personne entend, sent et voit en allant au travail ?",
        },
      },
    },
  },
  bestseller: {
    brief: {
      es: "Bajo el tejado, a la luz de la luna y al calor de la estufa, escribes en español las primeras páginas de tu novela. Por la habitación hay hallazgos que despiertan historias: una carta sellada, un baúl cerrado, una ventana a la noche, una caja llena de cartas de ideas.",
      fr: "Sous le toit, au clair de lune et à la chaleur du poêle, tu écris en français les premières pages de ton roman. Dans la pièce se trouvent des objets qui font naître des histoires : une lettre cachetée, un coffre fermé à clé, une fenêtre ouverte sur la nuit, une boîte pleine de cartes à idées.",
    },
    tasks: {
      ersterSatz: {
        title: { es: "El mundo de tu historia", fr: "L’univers de ton histoire" },
        body: {
          es: "Abre la carta y crea un mapa mental de tus personajes y de los lugares donde ocurre la historia.",
          fr: "Ouvre la lettre et crée une carte mentale de tes personnages et des lieux de l’action.",
        },
        hint: {
          es: "Una visión de conjunto bien conectada ayuda muchísimo a construir poco a poco el mundo de tu historia.",
          fr: "Une vue d’ensemble reliée t’aide énormément à construire peu à peu l’univers de ton histoire.",
        },
      },
      spuren: {
        title: { es: "Secretos", fr: "Secrets" },
        body: {
          es: "¿Qué hay en el baúl? Piensa en dos acontecimientos sorprendentes que den a tu historia una tensión especial.",
          fr: "Qu’y a-t-il dans le coffre ? Imagine deux événements surprenants qui donnent à ton histoire un suspense particulier.",
        },
        hint: {
          es: "Giros inesperados, sentimientos, emociones: haz que tu historia cobre vida.",
          fr: "Rebondissements inattendus, sentiments, émotions – donne vie à ton histoire.",
        },
      },
      sinne: {
        title: { es: "Con todos los sentidos", fr: "Avec tous les sens" },
        body: {
          es: "Describe la vista desde esta ventana en una noche de tu historia; usa tantos sentidos como puedas para que la historia se viva más.",
          fr: "Décris la vue depuis cette fenêtre lors d’une nuit de ton histoire – utilise autant de sens que possible pour rendre l’histoire plus vivante.",
        },
        hint: {
          es: "Lo que vemos, olemos, oímos y sentimos es diferente para cada persona. Describe tu percepción con todo detalle.",
          fr: "Ce que nous voyons, sentons, entendons et ressentons varie d’une personne à l’autre. Décris très précisément ta perception.",
        },
      },
      wendung: {
        title: { es: "El giro", fr: "Le rebondissement" },
        body: {
          es: "Tu tutor lanza una nueva idea para tu historia. Encuentra la manera de incorporarla para seguir desarrollando tu historia.",
          fr: "Ton tuteur lance une nouvelle impulsion pour ton histoire. Trouve un moyen de l’intégrer pour développer ton histoire.",
        },
        hint: {
          es: "Si no te gusta la propuesta de tu tutor, sigue construyendo tu historia como tú quieras escribirla.",
          fr: "Si la proposition de ton tuteur ne te plaît pas, continue ton histoire comme tu as envie de l’écrire.",
        },
      },
    },
  },
  studio: {
    brief: {
      es: "Ruedas tu serie en el plató 1 de Lenguini Film Studios. Sobre el escenario montas tu propio decorado: Florencia, Venecia, la Quinta Avenida de Nueva York, las Montañas Rocosas o la selva. Repartes hasta tres papeles, eliges su vestuario y colocas a cada personaje en su sitio. A través del visor de la cámara eliges el objetivo y el plano y capturas tu escena. Desarrollas la serie en español y escribes el guion del primer episodio.",
      fr: "Tu tournes ta série sur le plateau 1 des Lenguini Film Studios. Sur la scène, tu installes ton propre décor : Florence, Venise, la Cinquième Avenue à New York, les Montagnes Rocheuses ou la jungle. Tu distribues jusqu’à trois rôles, choisis leurs costumes et places chacun à sa marque. Dans le viseur de la caméra, tu choisis l’objectif et la valeur de plan, et tu enregistres ta scène. Tu développes la série en français et tu écris le scénario du premier épisode.",
    },
    tasks: {
      logline: {
        title: { es: "El concepto", fr: "Le concept" },
        body: {
          es: "El concepto de tu serie: piensa en un tema que te encante y reúne en 10 minutos tantas asociaciones como puedas en un mapa mental.",
          fr: "Le concept de ta série : pense à un thème qui te passionne et rassemble en 10 minutes autant d’associations que possible sous forme de carte mentale.",
        },
        hint: {
          es: "Al hacer asociaciones creas conexiones valiosas que te ayudarán a dar forma a tu historia.",
          fr: "En faisant des associations, tu crées des liens précieux qui t’aideront à construire ton histoire !",
        },
      },
      figur: {
        title: { es: "El personaje principal", fr: "Le personnage principal" },
        body: {
          es: "Describe a tu personaje principal con el mayor detalle posible. Haz un dibujo y ponle etiquetas. Añade también sus convicciones, emociones y sentimientos.",
          fr: "Décris ton personnage principal de la manière la plus détaillée possible. Fais un dessin et annote-le. Ajoute aussi ses convictions, ses émotions et ses sentiments.",
        },
        hint: {
          es: "Cuantos más detalles le des, más profundo e interesante será tu personaje.",
          fr: "Plus tu ajoutes de détails, plus ton personnage devient profond et intéressant.",
        },
      },
      drehplan: {
        title: { es: "Guion y localizaciones", fr: "Scénario et lieux de tournage" },
        body: {
          es: "Escribe una versión breve del guion del primer episodio. Crea personajes alrededor del protagonista y piensa en las localizaciones.",
          fr: "Rédige une version courte du scénario du premier épisode. Crée des personnages autour du personnage principal et réfléchis aux lieux de tournage.",
        },
        hint: {
          es: "¿Cómo puedes convencer al público de tu historia? La tensión y los personajes profundos son herramientas estupendas para lograrlo.",
          fr: "Comment convaincre le public de ton histoire ? Le suspense et des personnages profonds sont d’excellents outils pour y parvenir.",
        },
      },
      klappe: {
        title: { es: "Escena 1, toma 1", fr: "Scène 1, prise 1" },
        body: {
          es: "Escribe la primera escena completa. Usa el guion como base y da forma a tu éxito de Netflix en forma de diálogo.",
          fr: "Écris la première scène en entier. Appuie-toi sur le scénario et donne forme à ton succès Netflix sous forme de dialogue.",
        },
        hint: {
          es: "Usa tu mapa mental y tu guion para dar estructura a tus ideas mientras escribes.",
          fr: "Utilise ta carte mentale et ton scénario pour structurer tes idées pendant l’écriture.",
        },
      },
    },
  },
  business: {
    brief: {
      es: "Inventa junto con tu tutor un producto nuevo y funda con él tu primer pequeño negocio. El taller del patio trasero te sirve de inspiración: una pared llena de ideas, un aparato cotidiano desmontado, muestras de materiales, prototipos de cartón y un puesto de mercado junto a la puerta, donde vendes por primera vez.",
      fr: "Invente avec ton tuteur un nouveau produit et crée grâce à lui ta première petite entreprise. L’atelier de l’arrière-cour t’inspire : un mur plein d’idées, un appareil du quotidien démonté, des échantillons de matériaux, des prototypes en carton – et un étal près du portail, où tu fais ta première vente.",
    },
    tasks: {
      befragen: {
        title: { es: "¿Qué nos falta en el día a día?", fr: "Qu’est-ce qui nous manque au quotidien ?" },
        body: {
          es: "Piensa en lo que te falta en el día a día y en lo que te molesta. En nuestra pizarra creativa, imagina cómo podría ser un producto o un servicio que nos ayude como sociedad.",
          fr: "Réfléchis à ce qui te manque au quotidien et à ce qui te dérange. Sur notre tableau blanc créatif, imagine à quoi pourrait ressembler un produit ou un service qui nous aide en tant que société.",
        },
        hint: {
          es: "Pregunta a las personas de tu entorno qué desearían en su día a día. Combinar muchas respuestas suele llevar a ideas geniales.",
          fr: "N’hésite pas à demander aux gens autour de toi ce qu’ils aimeraient au quotidien. Combiner beaucoup de réponses mène souvent à de super idées.",
        },
      },
      ideen: {
        title: { es: "Desmontar y repensar", fr: "Démonter et repenser" },
        body: {
          es: "Toma un objeto cotidiano y descomponlo por escrito en todas sus piezas. Piensa ahora cómo podrías construir algo nuevo con esas piezas y con las ideas de antes.",
          fr: "Prends un objet du quotidien et décompose-le par écrit en toutes ses pièces. Réfléchis maintenant à la manière de construire quelque chose de nouveau avec ces pièces et les idées précédentes.",
        },
        hint: {
          es: "A veces las ideas menos convencionales son las mejores, precisamente porque nadie piensa en ellas.",
          fr: "Parfois, les idées les moins conventionnelles sont les meilleures, justement parce que personne n’y pense.",
        },
      },
      iterieren: {
        title: { es: "Prototipo y precio", fr: "Prototype et prix" },
        body: {
          es: "Esboza un primer prototipo con ayuda de la IA. Decide también un precio y a quién quieres vender el producto.",
          fr: "Esquisse un premier prototype à l’aide de l’IA. Fixe aussi un prix et décide à qui tu veux vendre le produit.",
        },
        hint: {
          es: "Si tu producto es único y a la vez útil para muchas personas, el valor de tu producto o servicio aumenta enseguida.",
          fr: "Si ton produit est unique et utile à beaucoup de gens en même temps, la valeur de ton produit ou de ton service augmente aussitôt.",
        },
      },
      pitchen: {
        title: { es: "La primera venta", fr: "La première vente" },
        body: {
          es: "Piensa en una estrategia para vender tu producto a la gente en el puesto del mercado. Tu tutor hace de cliente escéptico. Convéncelo de tu visión.",
          fr: "Imagine une stratégie pour vendre ton produit aux gens devant l’étal du marché. Ton tuteur joue un client sceptique. Convaincs-le de ta vision.",
        },
        hint: {
          es: "Piensa en lo que mueve a las personas y en cómo podrías contar una historia que envuelva tu producto.",
          fr: "Réfléchis à ce qui touche les gens et à la manière de raconter une histoire qui met ton produit en valeur.",
        },
      },
    },
  },
};

/** Text in der Zielsprache (bei `german` auf Deutsch). Leere Felder bleiben leer. */
function pick(l: L, extra: ES_FR | undefined, lang: TargetLang, german: boolean): string {
  if (!l.de && !l.en) return "";
  if (german || lang === "de") return l.de;
  if (lang === "en") return l.en;
  return extra?.[lang] ?? l.en;
}

export function briefIn(room: RoomInfo, lang: TargetLang, german = false): string {
  return pick(room.brief, T[room.id].brief, lang, german);
}

export function taskIn(room: RoomId, task: RoomTask, field: "title" | "body" | "hint", lang: TargetLang, german = false): string {
  return pick(task[field], T[room].tasks[task.id]?.[field], lang, german);
}
