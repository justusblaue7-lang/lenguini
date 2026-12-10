/**
 * Aufgabenstellungen in der Zielsprache: Projektauftrag und die vier Aufgaben jedes Raums
 * (Titel, Aufgabe, Tipp) auf Spanisch und Französisch. Deutsch und Englisch stehen in rooms.ts.
 * Der Raum zeigt die Aufgaben in der gewählten Zielsprache; ein Knopf blendet sie auf Deutsch ein.
 */
import type { L, RoomId, RoomInfo, RoomTask } from "./rooms";
import type { TargetLang } from "./vocab";

type ES_FR = { es: string; fr: string };
type TaskES_FR = { title: ES_FR; body: ES_FR; hint: ES_FR };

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
    tasks: {
      interessen: {
        title: { es: "Intereses, no posiciones", fr: "Des intérêts plutôt que des positions" },
        body: {
          es: "Dibuja un mapa de intereses: ¿quién participa, qué exige cada parte y qué interés hay detrás de cada demanda?",
          fr: "Esquisse une carte des intérêts : qui est concerné, que demande chaque camp – et quel intérêt se cache derrière chaque revendication ?",
        },
        hint: {
          es: "Intenta ponerte en el lugar de los tres partidos anotando las ventajas y oportunidades de cada proyecto.",
          fr: "Essaie de te mettre à la place des trois partis en notant les avantages et les chances de chaque projet.",
        },
      },
      perspektive: {
        title: { es: "Cambio de perspectiva", fr: "Changer de perspective" },
        body: {
          es: "Elige la posición que te parezca más convincente. Escribe un discurso breve para convencer a los otros dos partidos de tu proyecto.",
          fr: "Choisis la position qui te semble la plus convaincante. Écris un court discours pour convaincre les deux autres partis de ton projet.",
        },
        hint: {
          es: "Usa tus argumentos más fuertes al principio y al final de tu discurso.",
          fr: "Place tes arguments les plus forts au début et à la fin de ton discours.",
        },
      },
      klausel: {
        title: { es: "Artículo 3", fr: "Article 3" },
        body: {
          es: "Redacta un borrador de tratado que tenga en cuenta los deseos de cada partido.",
          fr: "Rédige un projet de traité qui tienne compte des souhaits de chaque parti.",
        },
        hint: {
          es: "Piensa en cómo pueden cooperar las distintas partes para beneficiarse juntas de la variedad de ideas de los proyectos.",
          fr: "Réfléchis à la manière dont les différentes parties peuvent coopérer pour profiter ensemble de la diversité des idées des projets.",
        },
      },
      runde: {
        title: { es: "La ronda de negociación", fr: "La séance de négociation" },
        body: {
          es: "Una negociación de 10 minutos. Tu tutor defiende las posiciones de la otra parte. Tú intentas imponer tus intereses.",
          fr: "Une négociation de 10 minutes. Ton tuteur défend les positions de l’autre camp. Tu essaies de faire valoir tes intérêts.",
        },
        hint: {
          es: "Anota el progreso que ha surgido de la conversación. ¿Cómo están los partidos entre sí en comparación con el inicio de la negociación?",
          fr: "Note les progrès issus de la discussion. Où en sont les partis les uns par rapport aux autres, comparé au début de la négociation ?",
        },
      },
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
      es: "En el plató está el decorado de tu serie: un piso de noche. Cámara, luz, sonido, vestuario y atrezo te esperan. Desarrollas la serie en español y escribes el guion del primer episodio.",
      fr: "Dans le studio se trouve le décor de ta série : un appartement la nuit. Caméra, lumière, son, costumes et accessoires t’attendent. Tu développes la série en français et tu écris le scénario du premier épisode.",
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
  office: {
    brief: {
      es: "Diseña la oficina y los procesos de tu equipo para 2035: ¿quién hace qué – personas, agentes de IA, robots o el equipo remoto? Convence a tu equipo y a la dirección en español.",
      fr: "Conçois le bureau et les processus de ton équipe pour 2035 : qui fait quoi – des personnes, des agents IA, des robots ou l’équipe à distance ? Convaincs ton équipe et la direction en français.",
    },
    tasks: {
      analyse: {
        title: { es: "¿Quién hace qué?", fr: "Qui fait quoi ?" },
        body: {
          es: "Observa el panel de agentes. Escribe un memorándum breve para tu equipo: ¿qué tres tareas podría asumir un agente de IA y cuáles deben quedarse en manos de personas? Justifica cada una.",
          fr: "Observe le cockpit des agents. Écris une courte note à ton équipe : quelles trois tâches un agent IA pourrait-il prendre en charge – et lesquelles doivent rester aux humains ? Justifie chaque choix.",
        },
        hint: {
          es: "Con «podría», «debería» y «tiene que» suenas equilibrado, y cada «porque» hace más fuerte tu memorándum.",
          fr: "Avec « pourrait », « devrait » et « doit », tu sembles nuancé – et chaque « parce que » renforce ta note.",
        },
      },
      ablauf: {
        title: { es: "Flujo de trabajo 2035", fr: "Processus 2035" },
        body: {
          es: "Rediseña en el muro de procesos un flujo de trabajo de tu equipo: reparte los pasos entre personas, agentes de IA, robots y el equipo remoto, y fija puntos de control humanos. Explica tus tres decisiones más importantes.",
          fr: "Reconstruis sur le mur des processus un déroulement de ton équipe : répartis les étapes entre humains, agents IA, robots et équipe à distance, et place des points de contrôle humains. Explique tes trois décisions les plus importantes.",
        },
        hint: {
          es: "Primero, luego, después: ordena los pasos también con el lenguaje. Para cada paso de IA, nombra un riesgo y cómo lo controlas.",
          fr: "D’abord, ensuite, après : ordonne aussi les étapes avec la langue. Pour chaque étape IA, cite un risque et comment tu le contrôles.",
        },
      },
      meeting: {
        title: { es: "La reunión híbrida", fr: "La réunion hybride" },
        body: {
          es: "Presenta tu nuevo flujo de trabajo en la sala de reuniones, a las personas presentes y al equipo remoto. Tu tutor plantea dos objeciones: «¿Y la protección de datos?» y «¿Va a desaparecer mi puesto?». Responde con calma y de forma convincente.",
          fr: "Présente ton nouveau processus dans la salle de réunion – aux personnes présentes et à l’équipe à distance. Ton tuteur soulève deux objections : « Et la protection des données ? » et « Mon poste va-t-il disparaître ? » Réponds avec calme et de manière convaincante.",
        },
        hint: {
          es: "Agradece la objeción, dale la razón donde la tenga y luego muestra tu solución.",
          fr: "Remercie pour l’objection, donne-lui raison là où elle a raison – puis montre ta solution.",
        },
      },
      strategie: {
        title: { es: "Estrategia 2035", fr: "Stratégie 2035" },
        body: {
          es: "Escribe para la dirección una estrategia en una página: tres medidas hasta 2035 (IA, robótica, trabajo híbrido), un riesgo para cada una y lo que la plantilla tiene que aprender para ello.",
          fr: "Rédige pour la direction une stratégie d’une page : trois mesures d’ici 2035 (IA, robotique, travail hybride), un risque pour chacune et ce que les collaborateurs doivent apprendre pour y arriver.",
        },
        hint: {
          es: "Objetivo – medida – riesgo – siguiente paso: las frases cortas y los verbos fuertes funcionan en la dirección.",
          fr: "Objectif – mesure – risque – prochaine étape : les phrases courtes et les verbes forts marchent bien face à une direction.",
        },
      },
    },
  },
  factory: {
    brief: {
      es: "Hazte cargo del turno en una planta casi totalmente automatizada: maneja las máquinas, dirige la línea desde el puesto de control y comunica averías y resultados en español.",
      fr: "Prends en charge l’équipe dans une usine presque entièrement automatisée : utilise les machines, pilote la ligne depuis le poste de pilotage et communique pannes et résultats en français.",
    },
    tasks: {
      rundgang: {
        title: { es: "Recorrido por la planta", fr: "Visite de l’atelier" },
        body: {
          es: "Explica la línea a una nueva compañera delante del gemelo digital: desde la pieza en bruto hasta el palé. Nombra cada estación y lo que ocurre en ella.",
          fr: "Explique la ligne à une nouvelle collègue devant le jumeau numérique : de la pièce brute à la palette. Nomme chaque poste et ce qui s’y passe.",
        },
        hint: {
          es: "Primero, después, a continuación, por último; y la pasiva ayuda: «La pieza se fresa».",
          fr: "D’abord, ensuite, puis, enfin – et le passif aide : « La pièce est fraisée. »",
        },
      },
      bedienen: {
        title: { es: "Manejar la máquina", fr: "Utiliser la machine" },
        body: {
          es: "Pon en marcha la célula del cobot en la tableta, en el orden correcto. Después escribe una instrucción de trabajo en cinco pasos con una norma de seguridad.",
          fr: "Mets en service la cellule du cobot sur la tablette – dans le bon ordre. Écris ensuite une consigne de travail en cinq étapes avec une règle de sécurité.",
        },
        hint: {
          es: "Las instrucciones de trabajo van en imperativo: «Comprueba… Pulsa… Espera hasta que…».",
          fr: "Les consignes de travail sont à l’impératif : « Vérifie… Appuie… Attends que… »",
        },
      },
      stoerung: {
        title: { es: "¡Avería!", fr: "Panne !" },
        body: {
          es: "La célula del robot notifica una avería. Escribe el parte de avería para mantenimiento: qué, dónde, desde cuándo y qué has hecho ya. Después informa por teléfono a la jefa de turno.",
          fr: "La cellule robotisée signale une panne. Rédige le rapport de panne pour la maintenance : quoi, où, depuis quand, ce que tu as déjà fait. Informe ensuite le chef d’équipe par téléphone.",
        },
        hint: {
          es: "Las preguntas con qué, dónde, cuándo ordenan el parte. Quédate en los hechos y marca las suposiciones con «probablemente».",
          fr: "Les questions quoi, où, quand structurent le rapport. Reste factuel – signale les suppositions avec « probablement ».",
        },
      },
      uebergabe: {
        title: { es: "El relevo de turno", fr: "La passation d’équipe" },
        body: {
          es: "Lleva la línea a través del pedido urgente desde el puesto de control. En el relevo, presenta los indicadores: qué salió bien, qué no, y una propuesta de mejora.",
          fr: "Fais passer la ligne à travers la commande urgente depuis le poste de pilotage. Lors de la passation, présente les indicateurs : ce qui a bien marché, ce qui n’a pas marché – et une idée d’amélioration.",
        },
        hint: {
          es: "Las cifras necesitan verbos: subir, bajar, reducirse a la mitad, mantenerse estable.",
          fr: "Les chiffres ont besoin de verbes : augmenter, baisser, diminuer de moitié, rester stable.",
        },
      },
    },
  },
  klinik: {
    brief: {
      es: "En el centro de simulación, atiende a un paciente cuyo estado cambia: valorar, actuar, hacer el relevo, reflexionar, como en una planta de hospital real, en español.",
      fr: "Au centre de simulation, prends en charge un patient dont l’état évolue : évaluer, agir, transmettre, analyser – comme dans un vrai service hospitalier, en français.",
    },
    tasks: {
      aufnahme: {
        title: { es: "El ingreso", fr: "L’admission" },
        body: {
          es: "Preséntate al paciente, explica lo que vas a hacer y haz una anamnesis breve: síntomas, dolor, alergias, medicación. Escribe el diálogo en ocho a diez líneas.",
          fr: "Présente-toi au patient, explique ce que tu vas faire et recueille une courte anamnèse : symptômes, douleur, allergies, traitements. Écris le dialogue en huit à dix lignes.",
        },
        hint: {
          es: "Las preguntas abiertas abren conversaciones: «¿Qué le trae por aquí?». Para el dolor: «En una escala del 0 al 10…».",
          fr: "Les questions ouvertes ouvrent la conversation : « Qu’est-ce qui vous amène ? » Pour la douleur : « Sur une échelle de 0 à 10… »",
        },
      },
      abcde: {
        title: { es: "Valorar con ABCDE", fr: "Évaluer avec ABCDE" },
        body: {
          es: "Inicia un escenario en el monitor. Valora al paciente con el esquema ABCDE, toma las constantes vitales, vigila el NEWS2 y anota cada hallazgo en una frase completa.",
          fr: "Lance un scénario sur le moniteur. Évalue le patient selon ABCDE, prends les constantes, surveille le NEWS2 – et note chaque observation dans une phrase complète.",
        },
        hint: {
          es: "Los hallazgos suenan profesionales en presente, con cifra y unidad: «La saturación está en el 88 por ciento».",
          fr: "Les observations sonnent professionnelles au présent, avec chiffre et unité : « La saturation est à 88 pour cent. »",
        },
      },
      sbar: {
        title: { es: "Relevo con SBAR", fr: "Transmission avec SAED" },
        body: {
          es: "Llama a la médica a través de la pantalla de telemedicina y transmite el caso con SBAR: situación, antecedentes, evaluación, recomendación, en 60 segundos como máximo.",
          fr: "Appelle la médecin via l’écran de télémédecine et transmets le patient selon SAED (SBAR) : situation, antécédents, évaluation, demande – en 60 secondes maximum.",
        },
        hint: {
          es: "Empieza con tu nombre, tu unidad y el motivo de la llamada. Termina con una petición clara.",
          fr: "Commence par ton nom, ton service et le motif de l’appel. Termine par une demande claire.",
        },
      },
      reflexion: {
        title: { es: "El debriefing", fr: "Le débriefing" },
        body: {
          es: "En el debriefing, describe con ayuda de la línea de tiempo qué pasó, qué salió bien y qué harías de otra manera la próxima vez, y formula un objetivo de aprendizaje para tu equipo.",
          fr: "Au débriefing, décris à l’aide de la chronologie ce qui s’est passé, ce qui a bien marché et ce que tu ferais autrement la prochaine fois – et formule un objectif d’apprentissage pour ton équipe.",
        },
        hint: {
          es: "Los mensajes en primera persona y el condicional ayudan: «La próxima vez yo… antes».",
          fr: "Les messages en « je » et le conditionnel aident : « La prochaine fois, je… plus tôt. »",
        },
      },
    },
  },
};

/** Text in der Zielsprache (bei `german` auf Deutsch). */
function pick(l: L, extra: ES_FR | undefined, lang: TargetLang, german: boolean): string {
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
