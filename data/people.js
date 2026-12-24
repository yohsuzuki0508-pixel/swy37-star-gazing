/* 試作用のデータ。名前もメッセージもすべて架空で、実在の参加者のものではない。本番ではこのファイルだけを差し替える。 */
(function(){
'use strict';
var NAMES={jp:'Haruka Sota Mio Ren Yui Kaito Aoi Daichi Saki Riku Yuna Hayato Miku Takumi Nanami Shota Ayaka Kenta Misaki Yuto Rina Tsubasa Honoka Ryo Akari Naoki Chihiro Koki Sakura Yuma Natsuki Shun Kana Itsuki Mei Ryota Hinata Asuka Taiga Kotone Makoto Airi Tomoya Hana Keita Momoka Sho Mizuki Yusei Ichika Kohei Reina Masato Shiori Haruto Miyu Kazuki Nao Atsushi Rio Tatsuya Kaho Jun Emi Shinji Moe Hiroki Sayaka Tetsu Ayumi Genki Marina Satoru Wakana Issei Kokoro Minato Yuka Toma Risa',
 es:'Lucía Pablo Irene Álvaro Marta Hugo Nerea Javier Carmen',
 gr:'Eleni Nikos Danae Stavros Katerina Giorgos Ioanna Petros Myrto',
 cl:'Matías Antonia Benjamín Catalina Vicente Fernanda Joaquín Isidora Tomás',
 'do':'Yanelis Darío Camila Julián Rosmery Wilkin Altagracia Franklin Esmeralda',
 jm:'Tashana Kemar Shanice Andre Oshane Keisha',
 ca:'Maëlle Liam Priya Noah Chloé Ethan Simone Arjun Olivia',
 nz:'Aroha Tane Mereana Jack Anahera Wiremu Georgia Nikau Isla',
 mn:'Temuulen Anu Bilguun Saruul Enkhjin Tergel Nomin Batu Khulan',
 mz:'Nélio Graça Celso Yara Edson Lurdes Abel Ancha Helton',
 cm:'Nadège Samuel Aïcha Blaise Carine Fabrice Mireille Ousmane Estelle',
 pw:'Dilmei Sesario Ungil Ngirai Joleen Tewid Ebil Marcus Fumiko'};
Object.keys(NAMES).forEach(function(k){NAMES[k]=NAMES[k].split(' ')});
var MSG_ANY=[
 ['We stood at the rail and said nothing for an hour. Best conversation I had.'],
 ['You said you’d visit. I bought a second pillow.'],
 ['I was angry at you for a week on that ship. I’d give a lot for one more week.'],
 ['I kept your handwriting. It’s in my wallet.'],
 ['I pass the port sometimes. I always look.'],
 ['I was counting down to going home. I’ve been counting up ever since.'],
 ['You lent me a jacket on deck. I still have it. Come and get it.'],
 ['I told my grandmother about all of you. She asks about you by name.'],
 ['I got the job. The story I told in the interview was about you.'],
 ['We said we’d call every week. We lasted three. Let’s try again.'],
 ['To the one who sat with me when I cried by the stairs: I’m all right now.'],
 ['I never got your address. I have a letter for you.'],
 ['On bad days I say hello in all your languages. It takes a minute. It helps.'],
 ['Does anyone still have the video from the last night? I’m ready to watch it now.'],
 ['I learned your dance wrong, and now I teach it wrong to children.'],
 ['My roommate talked in three languages in her sleep. My flat is too quiet now.'],
 ['I read about the ship in the news. I needed to tell someone who would understand.'],
 ['Tell me one small thing about your day. That’s all I want.'],
 ['I never said sorry properly. I’m sorry. How are you?'],
 ['I say good morning in Greek to my cat now. Your fault.'],
 ['I still walk like the floor is moving when I’m happy.'],
 ['I have your flag on my wall. People ask. I talk for an hour.'],
 ['I’m getting married in June. You should all be there. I’m serious.'],
 ['If you think this isn’t about you, it is.'],
 ['I still set two alarms. One for me, one for the roommate who never woke up.'],
 ['A year on, I still say “see you on deck” when I mean “see you later.”'],
 ['You taught me how to say thank you in eleven languages. I have used every one.'],
 ['I was too shy to say it on the last night: you made me braver.'],
 ['Whoever left the guitar in the lounge, thank you. Those nights saved me.'],
 ['I came home and nobody understood. Then I remembered that 175 people do.'],
 ['I’m still bad at goodbyes. So: see you.'],
 ['To my discussion group: we never finished that argument. Round two?'],
 ['I kept the name tag. It’s on my desk, next to the photo from the pier.'],
 ['The sea was rough and I was sick for two days. You brought me crackers. I haven’t forgotten.'],
 ['I started the project we talked about at 2 a.m. It’s real now.'],
 ['If you ever come to my country, my mother has already decided what you’ll eat.'],
 ['I learned more at the dinner table than in any lecture.'],
 ['The stars were never that many again. I keep checking.'],
 ['To my cabin: I’m sorry about the snoring.'],
 ['I thought a few weeks was short. It turned out to be long enough to change a life.'],
 ['Someone asked me what the ship gave me. I said: people to miss.'],
 ['Still dancing badly. Still not sorry.'],
 ['You asked me a question on deck that I’m still answering.'],
 ['Thank you for laughing at my English and then helping me fix it.'],
 ['One year. Same sea, different us. Tell me who you’ve become.'],
 ['I haven’t written in months. It doesn’t mean I forgot. Write to me.']
];
var M_ES=[
 ['My house is your house. I mean it. Come.','Mi casa es su casa. Lo digo en serio. Vengan.','es'],
 ['I miss you more than I can say in English.','Los extraño más de lo que puedo decir en inglés.','es'],
 ['A year later, I still tell your stories as if they were mine.','Un año después, sigo contando sus historias como si fueran mías.','es']
],M_FR=[
 ['We arrived as strangers. I still can’t believe how we left.','On est arrivés en inconnus. Je n’en reviens toujours pas de la façon dont on est repartis.','fr'],
 ['Come and see me. The door is open and the pot is on the fire.','Venez me voir. La porte est ouverte et la marmite est sur le feu.','fr']
];
var MSG_BY={
 jp:[
  ['I was the quiet one. I was listening, and I remember everything you said.','あまり話せなかったけど、全部聞いていました。みんなの言葉、ちゃんと覚えています。','ja'],
  ['Morning exercises on a moving deck. I miss even that.','揺れるデッキでの朝の体操。あれすら恋しいです。','ja'],
  ['I quit my job after the ship. No regrets. Thank you for the push.','下船してから仕事を辞めました。後悔はないです。背中を押してくれてありがとう。','ja'],
  ['Let’s meet again. Not “someday.” Let’s pick a date.','「いつか」じゃなくて、日にちを決めてまた会おう。','ja'],
  ['My English was terrible, and you all waited for my words. That kindness changed me.','下手な英語を、みんな最後まで待ってくれた。あの優しさで変われました。','ja'],
  ['I can’t eat curry without thinking of the dining hall.','カレーを食べるたびに、船の食堂を思い出します。','ja']
 ],
 es:M_ES,cl:M_ES,'do':M_ES,cm:M_FR,ca:M_FR,
 mz:[
  ['I miss you all. In my language there is one word for it.','Tenho saudades de todos vocês.','pt'],
  ['The sea brought us together. It can do it again.','O mar juntou-nos. Pode voltar a fazê-lo.','pt']
 ]
};
/* 国: 英語名・星座と言葉の色。隣りあう国が同じ色に見えないように分ける */
var C={cm:['Cameroon','#8FE6A6'],ca:['Canada','#FF9C9C'],cl:['Chile','#8DB9FF'],'do':['Dominican Republic','#FFA3D6'],gr:['Greece','#86CCFF'],jm:['Jamaica','#FFE36E'],jp:['Japan','#FFC4A8'],mn:['Mongolia','#B9A6FF'],mz:['Mozambique','#FFB35C'],nz:['New Zealand','#84F0D2'],pw:['Palau','#66E2F2'],es:['Spain','#FFD084']};
var ORDER=['cm','ca','cl','do','gr','jm','jp','mn','mz','nz','pw','es'];
function counts(n){ /* 報告書の人数比に合わせる: 日本 79、外国は 8 人ずつ(ジャマイカ 5)と各国リーダー */
  var w={jp:79,jm:6},s=0,o={},t=0;ORDER.forEach(function(k){w[k]=w[k]||9;s+=w[k]});
  ORDER.forEach(function(k){o[k]=Math.max(1,Math.round(w[k]*n/s));t+=o[k]});o.jp=Math.max(1,o.jp+n-t);return o}
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
window.SG_PEOPLE=function(n){
  var ct=counts(n),by={},out=[],wi=0,R=rng(37),keys=[];
  ORDER.forEach(function(c,ci){for(var j=0;j<ct[c];j++,wi++){
    var own=MSG_BY[c],w=(own&&j%3===1)?own[Math.floor(j/3)%own.length]:MSG_ANY[(wi*7+ci*3)%MSG_ANY.length],nm=NAMES[c];
    keys.push([(j+R()*.9)/ct[c],{name:nm[j%nm.length],country:C[c][0],cc:c,tint:C[c][1],en:w[0],text:w[1]||'',lang:w[2]||'en'}])}});
  keys.sort(function(a,b){return a[0]-b[0]});
  /* 同じ言葉が続けて流れないように、近くに同じ文があれば後ろへ送る */
  var L=keys.map(function(k){return k[1]});
  for(var i=1;i<L.length;i++){for(var k=i;k<L.length;k++){var ok=true;for(var b=Math.max(0,i-10);b<i;b++)if(L[b].en===L[k].en||(b>i-4&&L[b].cc===L[k].cc&&L[k].cc!=='jp')||L[b].name===L[k].name){ok=false;break}
    if(ok){if(k!==i){var x=L.splice(k,1)[0];L.splice(i,0,x)}break}}}
  /* 最初の数通は、この場所が何なのかが一読で伝わるものから */
  ['We stood at the rail','You said you\u2019d visit','I was angry at you','I kept your handwriting','I pass the port','A year on, I still say'].reverse().forEach(function(h){for(var i=0;i<L.length;i++)if(L[i].en.indexOf(h)===0){L.unshift(L.splice(i,1)[0]);break}});
  L.forEach(function(p,i){p.id=i});return L};
})();
