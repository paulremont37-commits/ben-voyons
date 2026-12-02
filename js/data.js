window.BV = {
  ranks: [[0,'Sceptique'],[100,'Curieux'],[250,'Douteur'],[500,'Fluxeur'],[1000,'Maître du doute']],
  sentence: ['CRÉER','C’EST','DOUTER','ET DOUTER','C’EST','CRÉER'],
  gare:{lat:47.5897,lng:1.3405,name:'Gare de Blois'},
  places: [
    {id:1,lat:47.5858,lng:1.3308,radius:60,name:'Château royal',short:'Château royal',frag:'CRÉER',game:'order',x:62,y:34,target:'la façade du château',
     q:'Tout commence ici. Qui a le droit de créer ? Ou pas. Si, toi.',
     ar:'Des lettres flottent devant la façade. Retrouve le mot que les Certitudes ont éparpillé.',
     tip:'Touche les lettres dans l’ordre : C, R, É, E, R.'},
    {id:2,lat:47.5856,lng:1.333,radius:60,name:'Maison de la Magie',short:'Maison de la Magie',frag:'C’EST',game:'vf',x:44,y:46,target:'la façade et ses fenêtres',
     q:'Un dragon sort des fenêtres. Vrai ? Faux ? Peut-être.',
     ar:'Un faux dragon… ou un vrai ? Réponds à trois affirmations, deux bonnes réponses suffisent.',
     tip:'Dans le doute, réfléchis. C’est le but.'},
    {id:3,lat:47.588,lng:1.3325,radius:60,name:'Halle aux grains',short:'Halle aux grains',frag:'DOUTER',game:'rhythm',x:70,y:54,target:'la grande halle',
     q:'Le rythme d’abord. Puis le silence. Écoute.',
     ar:'Frappe quatre fois en rythme avec l’anneau. Puis ne touche plus rien.',
     tip:'Suis le battement, puis laisse le silence faire.'},
    {id:4,lat:47.5874,lng:1.3337,radius:60,name:'Escalier Denis Papin',short:'Escalier Denis Papin',frag:'ET DOUTER',game:'catch',x:36,y:64,target:'le grand escalier',
     q:'Je ne suis pas un escalier, mais je monte quand même… Vite ! Enfin… sans te presser.',
     ar:'Recule de trois pas : le mot EGO devient FLUX. Attrape la plaque avant qu’elle ne s’enfuie.',
     tip:'Touche la plaque avant qu’elle ne s’enfuie.'},
    {id:5,lat:47.5845,lng:1.3342,radius:60,name:'Rampe Chambourdin',short:'Rampe Chambourdin',frag:'C’EST',game:'silence',x:24,y:48,target:'la rampe',
     q:'Quatre minutes trente-trois. Sans toucher l’écran. Ça paraît long ? Ça l’est.',
     ar:'Pose ton téléphone, ne touche plus rien pendant 4′33″. Le silence est une œuvre.',
     tip:'Si tu touches l’écran, le silence recommence.'},
    {id:6,lat:47.5868,lng:1.3318,radius:60,name:'Mur des mots',short:'Mur des mots',frag:'CRÉER',game:'assemble',x:56,y:76,target:'le mur',
     q:'Les 300 plaques sont là. Il manque ta phrase.',
     ar:'Remets les six fragments dans l’ordre pour recomposer la phrase de Ben.',
     tip:'Il faut avoir récupéré les cinq autres fragments.'}
  ],
  vf:[
    ['Un dragon sort bien des fenêtres de la Maison de la Magie.',true,'Oui : il sort de la façade, avec sa fumée.'],
    ['La Seine traverse Blois.',false,'Faux : c’est la Loire.'],
    ['Le château de Blois possède un célèbre escalier à vis.',true,'Vrai : l’escalier François Ier.']
  ],
  devinettes:[
    {q:'Je ne suis pas un escalier, mais je monte quand même…',a:['La place Louis-XII','La rampe Chambourdin','Le pont Jacques-Gabriel'],ok:1},
    {q:'Plus on me remplit de certitudes, plus je suis vide. Que suis-je ?',a:['Un tonneau','Un esprit','Un coffre'],ok:1},
    {q:'On me dit en le niant, on me prouve en doutant. Qui suis-je ?',a:['Le mot','La question','Le silence'],ok:1},
    {q:'Je suis dans le mot « fondation » mais pas dans « certitude ». Qui suis-je ?',a:['Le F','Le D','Le N'],ok:0}
  ],
  secrets:{
    silence:{n:'Le Silence',t:'4′33″ sans rien toucher. John Cage serait fier.',g:'🤫'},
    readymade:{n:'Le readymade caché',t:'Un septième lieu, près de la Halle aux grains. Personne ne te l’avait dit.',g:'🚽'},
    shake:{n:'Secoue-moi',t:'Tu as secoué Peut-Être. Il doute encore plus fort.',g:'🌀'},
    peut:{n:'Peut-Être ?',t:'Sept fois sur Peut-Être. Il a fini par répondre.',g:'❓'},
    nuit:{n:'Nuit blanche',t:'Tu doutes à des heures où les Certitudes dorment.',g:'🌙'}
  },
  words:['doute','art ?','moi','rien','pourquoi','tout','vrai ?','ego','non','oui ?','qui ?','flux','beau ?','quoi','vie','peut-être','idée','mot','je','ici ?','où','si','ça','?'],
  faq:[
    ['Faut-il vraiment la caméra ?','Elle fait apparaître les œuvres et les personnages dans la rue. Sans elle, utilise « Jouer sans AR » : tout le jeu reste accessible.'],
    ['Est-ce que mes images sont enregistrées ?','Non. Aucune image n’est enregistrée ni envoyée. Le flux caméra reste sur ton téléphone.'],
    ['Combien de temps dure le parcours ?','Compte environ une heure à ton rythme. Les bonus de temps récompensent les parcours rapides, pas obligatoires.'],
    ['Je suis perdu, que faire ?','Ouvre la carte, choisis un lieu, puis utilise l’indice (−15 doutes) ou scanne le QR code du lieu.'],
    ['Je peux rejouer ?','Oui : Profil → Recommencer la partie. Ta progression est sauvegardée sur ton téléphone.']
  ],
  board:[['Hugo',740],['Léa',610],['Mathis',480],['Sofia',320],['Yanis',190]]
};
