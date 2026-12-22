
const $ = id => document.getElementById(id);

function esc(value){
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[ch]));
}

function tags(values){
  return values?.length
    ? '<div class="tags">'+values.map(v=>'<span class="tag">'+esc(v)+'</span>').join('')+'</div>'
    : '<span class="alt">—</span>';
}

function render(){
  const q=$('q').value.trim().toLowerCase();
  const rarity=$('rarity').value;
  const cls=$('class').value;
  const section=$('section').value;
  const source=$('source').value;

  const filtered=window.CARD_DB.filter(c=>{
    const hay=[c.name,c.altName].join(' ').toLowerCase();
    return (!q||hay.includes(q))
      &&(!rarity||c.rarity===rarity)
      &&(!cls||c.cardClass===cls)
      &&(!section||c.section===section)
      &&(!source||c[source].length>0);
  });

  $('resultCount').textContent='Showing '+filtered.length+' of '+window.CARD_DB.length+' cards';

  const showIcon=$('showIcon').checked;
  const showDraw=$('showDraw').checked;
  const showSelector=$('showSelector').checked;
  const showRandom=$('showRandom').checked;

  $('results').innerHTML=filtered.length
    ? filtered.map(c=>
      '<article class="card"><div class="top"><div class="card-heading">'+
      (showIcon&&c.icon
        ? '<img class="card-icon" src="'+esc(c.icon)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">'
        : '')+
      '<div><div class="name">'+esc(c.name)+
      (c.altName
        ? '<span class="alt-inline"> - '+esc(c.altName)+'</span>'
        : '<span class="alt-inline invisible">&nbsp;</span>')+
      '</div></div></div></div>'+
      ((showDraw||showSelector||showRandom)
        ? '<div class="meta">'+
          (showDraw?'<div class="meta-row"><b>Draw</b>'+tags(c.cardSummon)+'</div>':'')+
          (showSelector?'<div class="meta-row"><b>Selector</b>'+tags(c.selector)+'</div>':'')+
          (showRandom?'<div class="meta-row"><b>Random</b>'+tags(c.random)+'</div>':'')+
          '</div>'
        : '')+
      '</article>'
    ).join('')
    : '<div class="empty">No cards match those filters.</div>';
}

// Search, filters and display toggles
['q','rarity','class','section','source','showIcon','showDraw','showSelector','showRandom']
  .forEach(id=>$(id).addEventListener(id==='q'?'input':'change',render));

$('qMobile').addEventListener('input',()=>{
  $('q').value=$('qMobile').value;
  render();
});

$('q').addEventListener('input',()=>{
  $('qMobile').value=$('q').value;
});

// Cards per row slider
const cardsPerRow=$('cardsPerRow');
const cardsPerRowValue=$('cardsPerRowValue');
const results=$('results');

function updateCardsPerRow(){
  const count=Number(cardsPerRow.value);

  results.style.setProperty('--cards-per-row',count);
  cardsPerRowValue.textContent=count;
}

cardsPerRow.addEventListener('input',updateCardsPerRow);
updateCardsPerRow();

// Back to top
const backToTop=$('backToTop');

function updateBackToTop(){
  backToTop.classList.toggle('visible',window.scrollY>300);
}

window.addEventListener('scroll',updateBackToTop,{passive:true});
backToTop.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
updateBackToTop();

// Night mode
$('nightMode').addEventListener('change',()=>{
  document.body.classList.toggle('night-mode',$('nightMode').checked);
});

render();
