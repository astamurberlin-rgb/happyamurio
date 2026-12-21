/* Meal (20.12.2026) · нормы веществ под человека (Астамур 20.12.2026, «да» на пачку 1 треда «Подсказывать, каких веществ не хватает»).
 *
 * Журнал (jrNorm, jrPctOf) и бот (nutrMeta) берут норму из JR_N[id].rec и JR_MAC[...].rec. Этот файл не заводит своих
 * полей, а подставляет в rec норму под пол, возраст и вес из профиля (HappyPerson: sex, birthday, последний вес).
 * Профиль пустой — остаются общие нормы из index.html (одна норма для взрослого).
 *
 * Откуда каждое число — поле s у строки ниже и data/NUTRIENT-NORMS.md (там же таблица целиком и дата проверки).
 * Поменял число — поправь и строку, и data/NUTRIENT-NORMS.md одним изменением.
 *
 *   MealNorms.apply()   — подставить нормы для текущего профиля; дёшево, вызывается перед каждым расчётом журнала;
 *   MealNorms.who()     — {sex, age, kg, personal, child, label} — для кого посчитаны нормы;
 *   MealNorms.source(id)— {t, url, checked} — откуда норма вещества (для ответа «откуда норма»).
 */
(function(root){
  var CHECKED='2026-12-20';
  var SRC={
    efsa:{t:'EFSA, Dietary Reference Values for nutrients — Summary report, 2017 (обновление 2019), таблицы 3, 5, 7, 9, 11',url:'https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf'},
    efsaE:{t:'EFSA, Dietary Reference Values for nutrients — Summary report, 2017, таблица 1 (энергия, активность 1,6) и норма на мегаджоуль',url:'https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf'},
    who:{t:'ВОЗ: йод — WHO/UNICEF/ICCIDD 2007; натрий — WHO Guideline: Sodium intake for adults and children, 2012',url:'https://www.who.int/publications/i/item/9789241504836'},
    whoAA:{t:'ВОЗ/ФАО/УООН: Protein and amino acid requirements in human nutrition, 2007 (WHO TRS 935), мг на кг веса',url:'https://www.who.int/publications/i/item/9789241209359'}
  };
  /* разные у мужчин и женщин (EFSA, таблицы 5, 7, 9, 11). Цинк — при фитатах 600 мг в день, как общая норма */
  var SEX={
    male:  {vA:750,vE:13,b6:1.7,vC:110,zn:11.7,cu:1.6,mg:350,fl:3.4,fe:11},
    female:{vA:650,vE:11,b6:1.6,vC:95, zn:9.3, cu:1.3,mg:300,fl:2.9,fe:16}
  };
  /* железо женщинам: EFSA делит по менопаузе (16 до, 11 после), не по возрасту. В профиле её нет — граница 50 лет */
  var FE_POST_AGE=50, FE_POST=11;
  /* средний расход энергии, МДж в день, активность 1,6 (EFSA, таблица 1): [возраст до, мужчины, женщины] */
  var MJ=[[30,11.2,9.0],[40,10.8,8.7],[50,10.7,8.6],[60,10.5,8.5],[70,9.6,7.8],[200,9.5,7.7]];
  /* аминокислоты, мг на кг веса (ВОЗ 2007); общая норма в index.html — на 75 кг */
  var AA={his:10,ile:20,leu:39,lys:30,met:15,phe:25,thr:15,trp:4,val:26};
  var WHICH={vA:'efsa',vE:'efsa',b6:'efsa',vC:'efsa',zn:'efsa',cu:'efsa',mg:'efsa',fl:'efsa',fe:'efsa',ca:'efsa',p:'efsa',
    b1:'efsaE',b3ne:'efsaE',la:'efsaE',ala3:'efsaE',na:'who',i:'who'};
  Object.keys(AA).forEach(function(id){ WHICH[id]='whoAA' });

  var BASE=null, KEY=null, WHO={personal:false};
  function base(){
    if(BASE||typeof JR_N==='undefined') return BASE;
    BASE={n:{},p:null};
    Object.keys(JR_N).forEach(function(id){ BASE.n[id]=JR_N[id].rec });
    var pm=(typeof JR_MAC!=='undefined'?JR_MAC:[]).filter(function(x){ return x.id==='p' })[0]; BASE.p=pm?pm.rec:null;
    return BASE;
  }
  function today(){ var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2) }
  function person(){
    var d=null; try{ d=root.HappyPerson?root.HappyPerson.data():null }catch(e){}
    var pr=d&&d.profile||{}, sex=pr.sex==='male'||pr.sex==='female'?pr.sex:'';
    var age=NaN; try{ if(pr.birthday&&root.HappyGoals) age=root.HappyGoals.ageAt(pr.birthday,today()) }catch(e){}
    var kg=d&&d.latest&&+d.latest.kg; if(!(kg>=30&&kg<=300)) kg=null;
    return {sex:sex,age:age>=0&&age<130?age:null,kg:kg};
  }
  function r1(x){ return Math.round(x*10)/10 }
  function label(w){
    if(w.child) return null;
    var s=w.sex==='male'?'мужчины':w.sex==='female'?'женщины':'';
    if(!s) return w.kg?'для веса '+r1(w.kg).toString().replace('.',',')+' кг':null;
    return 'для '+s+(w.age!=null?' '+w.age+' '+years(w.age):'');
  }
  function years(n){ var a=n%10, b=n%100; return a===1&&b!==11?'года':'лет' }   // «для женщины 41 года», «36 лет»
  function apply(){
    var B=base(); if(!B) return WHO;
    var w=person(), key=w.sex+'|'+w.age+'|'+w.kg; if(key===KEY) return WHO; KEY=key;
    Object.keys(B.n).forEach(function(id){ if(JR_N[id]) JR_N[id].rec=B.n[id] });
    var pm=(typeof JR_MAC!=='undefined'?JR_MAC:[]).filter(function(x){ return x.id==='p' })[0]; if(pm) pm.rec=B.p;
    var child=w.age!=null&&w.age<18;
    WHO={sex:w.sex,age:w.age,kg:w.kg,child:child,personal:false};
    if(child){ WHO.label=null; return WHO }
    function set(id,v){ if(JR_N[id]&&v!=null) JR_N[id].rec=v }
    if(w.kg){
      if(pm) pm.rec=Math.round(0.83*w.kg);                                       // белок: 0,83 г на кг (EFSA, таблица 3)
      Object.keys(AA).forEach(function(id){ set(id,r1(AA[id]*w.kg/1000)) });   // мг на кг → г в день
      WHO.personal=true;
    }
    if(w.sex){
      var S=SEX[w.sex]; Object.keys(S).forEach(function(id){ set(id,S[id]) });
      if(w.sex==='female'&&w.age!=null&&w.age>=FE_POST_AGE) set('fe',FE_POST);
      if(w.age!=null){
        set('ca',w.age<25?1000:950);
        var row=MJ.filter(function(x){ return w.age<x[0] })[0], mj=w.sex==='male'?row[1]:row[2];
        set('b1',r1(0.1*mj)); set('b3ne',Math.round(1.6*mj));                     // B1 0,1 мг и ниацин 1,6 мг НЭ на МДж
        set('la',r1(0.04*mj*1000/37)); set('ala3',r1(0.005*mj*1000/37));          // 4 % и 0,5 % энергии, 37 кДж на грамм жира
      }
      WHO.personal=true;
    }
    WHO.label=label(WHO);
    return WHO;
  }
  root.MealNorms={
    apply:apply,
    who:function(){ return apply() },
    source:function(id){ var k=WHICH[id]||'efsa', s=SRC[k]; return s?{t:s.t,url:s.url,checked:CHECKED}:null },
    _reset:function(){ KEY=null }
  };
})(window);
