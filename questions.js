// Private deck. Each block has five easy, five medium and five hard prompts.
// The first spelling is displayed. Other spellings also block a fake submission.
const levels=['Easy','Medium','Hard']
const deck=[]
function group(category,format,data){
 data.split(';').forEach((row,i)=>{
  const [key,answer,...aliases]=row.trim().split('|')
  deck.push({category,level:levels[Math.floor(i/5)],text:format(key,i),answer,aliases})
 })
}
// https://worldcapitals.com/capitals/
group('General Knowledge',country=>'What is the capital of '+country+'?',
 'France|Paris;Japan|Tokyo;Italy|Rome|Roma;the United Kingdom|London;Germany|Berlin;'+
 'Canada|Ottawa;Australia|Canberra;Portugal|Lisbon|Lisboa;Spain|Madrid;South Korea|Seoul;'+
 'Bhutan|Thimphu|Thimbu;Georgia (the country)|Tbilisi|Tiflis;Armenia|Yerevan|Erevan;Kyrgyzstan|Bishkek;Egypt|Cairo|Al Qahirah')
// https://en.wikipedia.org/wiki/List_of_chemical_elements
group('Science',symbol=>'Which element has the chemical symbol '+symbol+'?',
 'H|Hydrogen;C|Carbon;O|Oxygen;Fe|Iron;Au|Gold;Ag|Silver;Na|Sodium;Cu|Copper;He|Helium;Ne|Neon;'+
 'W|Tungsten|Wolfram;Sn|Tin;Pb|Lead;Hg|Mercury|Quicksilver;Sb|Antimony')
// https://en.wikipedia.org/wiki/List_of_presidents_of_the_United_States
group('History',n=>'What was the surname of the '+n+' US president?',
 '1st|Washington|George Washington;16th|Lincoln|Abraham Lincoln;44th|Obama|Barack Obama;35th|Kennedy|John F Kennedy|JFK|John Kennedy;46th|Biden|Joe Biden;'+
 '3rd|Jefferson|Thomas Jefferson;32nd|Roosevelt|Franklin D Roosevelt|FDR|Franklin Roosevelt;40th|Reagan|Ronald Reagan;37th|Nixon|Richard Nixon;39th|Carter|Jimmy Carter;'+
 '4th|Madison|James Madison;5th|Monroe|James Monroe;7th|Jackson|Andrew Jackson;11th|Polk|James K Polk|James Polk;28th|Wilson|Woodrow Wilson')
// https://www.pixar.com/feature-films/
group('Movies',(key,i)=>i<10?'Which Pixar film came out in '+key+'?':'In which year did Pixar release '+key+'?',
 '1995|Toy Story|Toy Story 1;2003|Finding Nemo;2006|Cars|Cars 1;2010|Toy Story 3;2004|The Incredibles|Incredibles;'+
 '2007|Ratatouille;2008|WALL-E;2009|Up;2012|Brave;2021|Luca;'+
 'A Bug’s Life|1998;Monsters, Inc.|2001;Toy Story 2|1999;Finding Dory|2016;Incredibles 2|2018')
// https://en.wikipedia.org/wiki/List_of_Olympic_Games_host_cities
group('Sports',year=>'Which city was the main host of the '+year+' Summer Olympics?',
 '2024|Paris;2012|London;2008|Beijing|Peking;2020 (held in 2021)|Tokyo;2000|Sydney;'+
 '2004|Athens|Athina;1996|Atlanta;1992|Barcelona;1988|Seoul;1980|Moscow|Moskva;'+
 '1976|Montreal;1972|Munich|Munchen;1956|Melbourne;1952|Helsinki;1920|Antwerp|Antwerpen')
// https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status
group('Technology',label=>'Which three-digit HTTP status code means “'+label+'”?',
 'OK|200;Not Found|404;Forbidden|403;Internal Server Error|500;Bad Request|400;'+
 'Created|201;No Content|204;Moved Permanently|301;Unauthorized|401;Service Unavailable|503;'+
 'I’m a teapot|418;Too Many Requests|429;Bad Gateway|502;Temporary Redirect|307;Conflict|409')
// https://en.wikipedia.org/wiki/List_of_animal_names
group('Weird Facts',key=>{
 const [animal,initial]=key.split('/')
 return 'Which collective noun beginning with '+initial+' can describe a group of '+animal+'?'
},'lions/P|Pride;geese on land/G|Gaggle;crows/M|Murder;owls/P|Parliament;giraffes/T|Tower;'+
 'flamingos/F|Flamboyance;rhinos/C|Crash;ferrets/B|Business;domestic cats/CLOW|Clowder;hyenas/CAC|Cackle;'+
 'porcupines/P|Prickle;hippos/B|Bloat;lemurs/C|Conspiracy;cobras/Q|Quiver;eagles/CONV|Convocation')
// Original word puzzles. Use literal spellings.
group('Funny Questions',s=>s,
 'A banana slips on itself. How many As are in BANANA?|3|three;How many Os does a GOOSE wear like glasses?|2|two;How many legs does a pair of three-legged stools have altogether?|6|six;How many letters in the word EMPTY even after lunch?|5|five;A cow says MOOO. How many letters did she type?|4|four;'+
 'A pirate doubles every R in PARROT. How many letters now?|8|eight;A robot eats all the vowels in ROBOT. How many letters survive?|3|three;Which letter appears exactly three times in CHEESE?|E;How many distinct letters can a sleepy BANANA remember?|3|three;If a cat writes MEOW backwards, what does it type?|WOEM;'+
 'How many pairs of adjacent identical letters are hiding in BOOKKEEPER?|3|three;Which letter is fourth from the end of SPAGHETTI?|E;A wizard deletes every second letter of PINEAPPLE, starting at position 2. What remains?|PNAPE;How many distinct letters are in MISSISSIPPI?|4|four;A parrot moves the first two letters of WAFFLE to the end in order. What does it say?|FFLEWA')
const categories=[...new Set(deck.map(q=>q.category))]
module.exports={deck,categories,levels}
