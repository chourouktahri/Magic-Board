(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const grid = $('gameGrid');
  const content = $('gameContent');
  let activeGame = '';
  let chosenColor = '#ff6b6b';
  let dotIndex = 0;
  let memoryState = null;
  let puzzleTiles = [];
  let puzzleSelected = null;
  let patternRound = 0;
  let oddRound = 0;
  let countRound = 0;
  let mazePos = [0, 0];
  let mazeMoves = 0;
  let mazeMap = [
    [0,0,1,0,0,0,0],
    [0,0,1,0,1,1,0],
    [1,0,0,0,0,1,0],
    [0,0,1,1,0,0,0],
    [0,1,0,0,0,1,0],
    [0,1,0,1,0,0,0],
    [0,0,0,1,1,0,0]
  ];
  const colors = ['#ff6b6b','#ffb84d','#ffe066','#69c58b','#55a8ed','#8875dc','#f28ac5','#8796aa'];
  const games = {
    dots: ['Connect the Dots','Follow each number in order and reveal a butterfly.','BRAIN'],
    coloring: ['Coloring Studio','Choose a picture and paint each part with your favorite colors.','CREATIVE'],
    numbers: ['Color by Numbers','Match the number with its color to finish the fish.','CREATIVE'],
    memory: ['Memory Match','Turn over two cards and find every matching pair.','BRAIN'],
    puzzle: ['Picture Puzzle','Swap the tiles until the picture is back in the right order.','PUZZLE'],
    pattern: ['Pattern Quest','Study the sequence and choose what should come next.','BRAIN'],
    odd: ['Find the Odd One','Look closely and tap the one that does not belong.','BRAIN'],
    count: ['Count & Choose','Count the objects and select the correct number.','BRAIN'],
    maze: ['Little Maze','Guide the little explorer through the maze to the star.','PUZZLE']
  };

  function frame(title, subtitle, category, body, meta = '') {
    content.innerHTML = `
      <div class="game-top">
        <div><span class="eyebrow">${category} · MAGIC BOARD</span><h2>${title}</h2><p>${subtitle}</p></div>
        <div class="level-pill">${meta || '✦ Have fun!'}</div>
      </div>
      <div class="play-area">${body}</div>`;
  }
  function toolbar(left, action = 'restart') {
    return `<div class="play-toolbar"><span>${left}</span><button class="soft-btn" type="button" data-action="${action}">↻ Restart</button></div>`;
  }
  function setFeedback(text) {
    const node = $('feedback');
    if (node) node.textContent = text;
  }
  function setProgress(done, total) {
    const fill = $('progressFill');
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, done / total * 100))}%`;
  }
  function complete(text) {
    const node = $('success');
    if (node) { node.hidden = false; node.textContent = text; }
  }
  function enterGame(name) {
    if (!games[name]) return;
    activeGame = name;
    $('homeView').hidden = true;
    $('gameView').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const [title, desc, category] = games[name];
    if (name === 'dots') startDots(title, desc, category);
    if (name === 'coloring') startColoring(title, desc, category);
    if (name === 'numbers') startNumbers(title, desc, category);
    if (name === 'memory') startMemory(title, desc, category);
    if (name === 'puzzle') startPuzzle(title, desc, category);
    if (name === 'pattern') { patternRound = 0; startPattern(title, desc, category); }
    if (name === 'odd') { oddRound = 0; startOdd(title, desc, category); }
    if (name === 'count') { countRound = 0; startCount(title, desc, category); }
    if (name === 'maze') startMaze(title, desc, category);
  }
  function goHome() {
    activeGame = '';
    $('gameView').hidden = true;
    $('homeView').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.addEventListener('click', event => {
    const open = event.target.closest('[data-open-game]');
    if (open) { enterGame(open.dataset.openGame); return; }
    if (event.target.closest('[data-go-home]')) { goHome(); return; }
    const filter = event.target.closest('[data-filter]');
    if (filter) {
      document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.toggle('active', btn === filter));
      document.querySelectorAll('.game-card').forEach(card => {
        card.hidden = filter.dataset.filter !== 'all' && card.dataset.category !== filter.dataset.filter;
      });
      return;
    }
    if (event.target.closest('#themeToggle')) {
      document.body.classList.toggle('dark');
      $('themeToggle').textContent = document.body.classList.contains('dark') ? '☾' : '☼';
      return;
    }
    const action = event.target.closest('[data-action]');
    if (action && activeGame) handleAction(action.dataset.action, event.target.closest('[data-action]'));
  });
  content.addEventListener('click', event => handleGameClick(event));
  content.addEventListener('change', event => {
    if (event.target.id === 'pictureChoice') renderColoringPicture(event.target.value);
  });

  function handleAction(action) {
    const [title, desc, category] = games[activeGame];
    if (action === 'restart') enterGame(activeGame);
  }
  function handleGameClick(event) {
    if (activeGame === 'dots') clickDots(event);
    else if (activeGame === 'coloring') clickColoring(event);
    else if (activeGame === 'numbers') clickNumbers(event);
    else if (activeGame === 'memory') clickMemory(event);
    else if (activeGame === 'puzzle') clickPuzzle(event);
    else if (activeGame === 'pattern') clickPattern(event);
    else if (activeGame === 'odd') clickOdd(event);
    else if (activeGame === 'count') clickCount(event);
    else if (activeGame === 'maze') clickMaze(event);
  }

  // 01 — Connect the Dots
  const dotPoints = [[250,40],[300,60],[355,85],[400,130],[365,174],[320,185],[285,162],[250,218],[215,162],[180,185],[135,174],[100,130]];
  function startDots(title, desc, category) {
    dotIndex = 0;
    const nodes = dotPoints.map((p,i) => `<g class="dot-node" data-dot="${i}"><circle cx="${p[0]}" cy="${p[1]}" r="15"/><text x="${p[0]}" y="${p[1]}">${i+1}</text></g>`).join('');
    frame(title, desc, category, `${toolbar('LEVEL 1 · BUTTERFLY')}
      <svg id="dotsSvg" class="game-canvas" viewBox="0 0 500 280" aria-label="Numbered butterfly dots">
        <path d="M250 40 Q352 20 400 130 Q390 210 285 162 Q250 246 215 162 Q110 210 100 130 Q145 20 250 40" fill="none" stroke="#d4e5f7" stroke-width="3" stroke-dasharray="6 8"/>
        <polyline id="dotPath" points="" fill="none" stroke="#388bdc" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <ellipse cx="250" cy="142" rx="13" ry="48" fill="#f3c66b" stroke="#8b6732" stroke-width="3"/>${nodes}
      </svg>
      <div class="progress"><span id="progressFill"></span></div><p class="feedback" id="feedback">Start with dot number 1.</p><div class="success" id="success" hidden></div>`);
  }
  function clickDots(event) {
    const node = event.target.closest('[data-dot]');
    if (!node) return;
    const index = Number(node.dataset.dot);
    if (index !== dotIndex) { setFeedback(`Try number ${dotIndex + 1}.`); return; }
    node.classList.add('done');
    const [x,y] = dotPoints[index], path = $('dotPath');
    const points = path.getAttribute('points');
    path.setAttribute('points', `${points}${points ? ' ' : ''}${x},${y}`);
    dotIndex++;
    setProgress(dotIndex, dotPoints.length);
    $('levelCounter') && ($('levelCounter').textContent = `${dotIndex}/${dotPoints.length}`);
    if (dotIndex === dotPoints.length) { setFeedback('All dots connected!'); complete('🦋 Amazing! You revealed the butterfly.'); }
    else setFeedback(`Great job! Find number ${dotIndex + 1}.`);
  }

  // 02 — Coloring Studio
  function coloringMarkup(kind) {
    if (kind === 'flower') {
      const centers = [[250,55],[307,88],[330,145],[307,202],[250,225],[193,202],[170,145],[193,88]];
      return centers.map((p,i) => `<ellipse class="paint-part" data-part="${i}" cx="${p[0]}" cy="${p[1]}" rx="32" ry="45" transform="rotate(${i*45} ${p[0]} ${p[1]})"/>`).join('') +
        '<circle class="paint-part" data-part="8" cx="250" cy="145" r="39"/><path d="M250 185 Q246 250 250 315" fill="none" stroke="#5a9365" stroke-width="11" stroke-linecap="round"/><path class="paint-part" data-part="9" d="M248 255 Q182 212 175 270 Q215 296 248 255Z"/><path class="paint-part" data-part="10" d="M252 278 Q315 232 330 286 Q284 310 252 278Z"/>';
    }
    if (kind === 'rocket') {
      return '<path class="paint-part" data-part="0" d="M250 30 Q330 95 300 245 L200 245 Q170 95 250 30Z"/><path class="paint-part" data-part="1" d="M200 185 L145 250 L205 238Z"/><path class="paint-part" data-part="2" d="M300 185 L355 250 L295 238Z"/><circle class="paint-part" data-part="3" cx="250" cy="125" r="28"/><path class="paint-part" data-part="4" d="M220 245 L280 245 L265 315 L235 315Z"/><path class="paint-part" data-part="5" d="M235 315 Q250 345 265 315Z"/>';
    }
    if (kind === 'house') {
      return '<polygon class="paint-part" data-part="0" points="90,150 250,35 410,150"/><rect class="paint-part" data-part="1" x="125" y="150" width="250" height="165"/><rect class="paint-part" data-part="2" x="220" y="225" width="60" height="90"/><rect class="paint-part" data-part="3" x="150" y="180" width="48" height="48"/><rect class="paint-part" data-part="4" x="302" y="180" width="48" height="48"/>';
    }
    return '<ellipse class="paint-part" data-part="0" cx="170" cy="112" rx="85" ry="58" transform="rotate(28 170 112)"/><ellipse class="paint-part" data-part="1" cx="170" cy="238" rx="85" ry="58" transform="rotate(-28 170 238)"/><ellipse class="paint-part" data-part="2" cx="330" cy="112" rx="85" ry="58" transform="rotate(-28 330 112)"/><ellipse class="paint-part" data-part="3" cx="330" cy="238" rx="85" ry="58" transform="rotate(28 330 238)"/><ellipse class="paint-part" data-part="4" cx="250" cy="175" rx="17" ry="88"/><circle class="paint-part" data-part="5" cx="250" cy="72" r="12"/><circle class="paint-part" data-part="6" cx="218" cy="35" r="8"/><circle class="paint-part" data-part="7" cx="282" cy="35" r="8"/>';
  }
  function renderColoringPicture(kind) {
    $('colorSvg').innerHTML = coloringMarkup(kind);
    $('paintCounter').textContent = `0 / ${$('colorSvg').querySelectorAll('.paint-part').length}`;
    $('feedback').textContent = 'Choose a color, then tap any part of the picture.';
  }
  function startColoring(title, desc, category) {
    chosenColor = colors[0];
    frame(title, desc, category, `${toolbar('YOUR CANVAS')}
      <div class="play-toolbar"><label>Picture <select id="pictureChoice" class="choice-btn"><option value="butterfly">Butterfly</option><option value="flower">Flower</option><option value="house">Little house</option><option value="rocket">Rocket</option></select></label><span id="paintCounter">0 / 8 colored</span></div>
      <svg id="colorSvg" class="game-canvas" viewBox="0 0 500 350" aria-label="Coloring picture"></svg>
      <span class="palette-label">PICK A COLOR</span><div class="palette">${colors.map((c,i)=>`<button type="button" class="swatch${i===0?' selected':''}" data-color="${c}" style="background:${c}" aria-label="Color ${i+1}"></button>`).join('')}</div>
      <p class="feedback" id="feedback">Choose a color, then tap any part of the picture.</p>`);
    renderColoringPicture('butterfly');
  }
  function clickColoring(event) {
    const swatch = event.target.closest('[data-color]');
    if (swatch) {
      chosenColor = swatch.dataset.color;
      content.querySelectorAll('.swatch').forEach(item => item.classList.toggle('selected', item === swatch));
      setFeedback('Color selected! Now tap a part of your picture.');
      return;
    }
    const part = event.target.closest('.paint-part');
    if (!part) return;
    part.style.fill = chosenColor;
    part.dataset.painted = 'yes';
    const parts = [...$('colorSvg').querySelectorAll('.paint-part')];
    const painted = parts.filter(item => item.dataset.painted === 'yes').length;
    $('paintCounter').textContent = `${painted} / ${parts.length} colored`;
    setFeedback('Beautiful! Keep creating your artwork.');
    if (painted === parts.length) complete('🎨 Your artwork is complete! Beautiful colors!');
  }

  // 03 — Color by Numbers
  const numberedShapes = [
    [1,'ellipse',145,145,58,48],[2,'ellipse',215,108,57,43],[3,'ellipse',285,145,58,48],[4,'ellipse',215,190,57,43],
    [1,'circle',118,80,25],[2,'circle',165,230,25],[3,'circle',305,80,25],[4,'circle',350,190,25],
    [1,'polygon','90,145 38,100 38,190'],[2,'polygon','360,145 420,100 420,190']
  ];
  const numberColors = {1:'#ff7777',2:'#ffc14e',3:'#66a9ec',4:'#6bc99c'};
  function startNumbers(title, desc, category) {
    content.dataset.selectedNumber = '';
    const shape = numberedShapes.map(([n,type,...args],i) => {
      let body='',x=0,y=0;
      if(type==='ellipse'){[x,y]=args;body=`<ellipse cx="${x}" cy="${y}" rx="${args[2]}" ry="${args[3]}"/>`;}
      else if(type==='circle'){[x,y]=args;body=`<circle cx="${x}" cy="${y}" r="${args[2]}"/>`;}
      else body=`<polygon points="${args[0]}"/>`;
      const tx=type==='polygon'?(i===8?58:400):x, ty=type==='polygon'?145:y;
      return `<g class="number-part" data-number="${n}">${body}<text x="${tx}" y="${ty}">${n}</text></g>`;
    }).join('');
    frame(title, desc, category, `${toolbar('PICTURE 01 · HAPPY FISH')}
      <div class="control-row">${Object.entries(numberColors).map(([n,c])=>`<button class="choice-btn" type="button" data-number-choice="${n}"><span style="display:inline-block;width:13px;height:13px;border-radius:4px;background:${c};vertical-align:-2px;margin-right:5px"></span>${n}</button>`).join('')}</div>
      <svg id="numberSvg" class="game-canvas" viewBox="0 0 470 290" aria-label="Fish color by number">${shape}<circle cx="300" cy="132" r="7" fill="#173a68"/><path d="M324 165 Q344 175 325 185" fill="none" stroke="#173a68" stroke-width="4" stroke-linecap="round"/></svg>
      <div class="progress"><span id="progressFill"></span></div><p id="feedback" class="feedback">Choose a number above to start.</p><div id="success" class="success" hidden></div>`);
    $('numberSvg').dataset.done = '0';
  }
  function clickNumbers(event) {
    const choice = event.target.closest('[data-number-choice]');
    if (choice) {
      content.querySelectorAll('[data-number-choice]').forEach(b=>b.classList.toggle('selected',b===choice));
      content.dataset.selectedNumber = choice.dataset.numberChoice;
      setFeedback(`Now color the parts marked ${choice.dataset.numberChoice}.`);
      return;
    }
    const part = event.target.closest('.number-part');
    if (!part) return;
    const selected = content.dataset.selectedNumber;
    if (!selected) { setFeedback('Choose a number-color first.'); return; }
    if (part.dataset.number !== selected) { setFeedback(`This part needs color ${part.dataset.number}. Choose ${part.dataset.number}.`); return; }
    if (part.dataset.done) { setFeedback('This part is already colored. Find another one!'); return; }
    part.style.fill = numberColors[selected]; part.dataset.done = 'yes';
    part.querySelector('text').style.opacity = '0';
    const done = $('numberSvg').querySelectorAll('[data-done="yes"]').length;
    setProgress(done, numberedShapes.length);
    setFeedback('Correct! Keep finding the matching numbers.');
    if(done===numberedShapes.length) complete('🌈 Perfect! You finished the picture.');
  }

  // 04 — Memory Match
  function shuffle(array) {
    const a=[...array];
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function startMemory(title, desc, category) {
    const symbols=['🦋','🌙','🍓','🐳','🌸','⭐'];
    memoryState={cards:shuffle([...symbols,...symbols]).map((symbol,i)=>({id:i,symbol,shown:false,matched:false})),first:null,lock:false,moves:0,pairs:0};
    frame(title, desc, category, `${toolbar('MATCH ALL 6 PAIRS')}
      <div class="play-toolbar"><span id="memoryMoves">Moves: 0</span><span id="memoryPairs">Pairs: 0 / 6</span></div>
      <div class="memory-grid">${memoryState.cards.map(card=>`<button class="memory-card" type="button" data-card="${card.id}" aria-label="Hidden card">✦</button>`).join('')}</div>
      <p id="feedback" class="feedback">Flip any two cards to find a matching pair.</p><div id="success" class="success" hidden></div>`);
  }
  function clickMemory(event) {
    const cardEl=event.target.closest('[data-card]');
    if(!cardEl||memoryState.lock)return;
    const card=memoryState.cards.find(c=>c.id===Number(cardEl.dataset.card));
    if(!card||card.shown||card.matched)return;
    card.shown=true;cardEl.textContent=card.symbol;cardEl.classList.add('revealed');
    if(!memoryState.first){memoryState.first=card.id;return;}
    memoryState.moves++;
    const first=memoryState.cards.find(c=>c.id===memoryState.first);
    $('memoryMoves').textContent=`Moves: ${memoryState.moves}`;
    if(first.symbol===card.symbol){
      first.matched=true;card.matched=true;memoryState.pairs++;
      content.querySelectorAll(`[data-card="${first.id}"],[data-card="${card.id}"]`).forEach(el=>el.classList.add('matched'));
      memoryState.first=null;
      $('memoryPairs').textContent=`Pairs: ${memoryState.pairs} / 6`;
      setFeedback('Match found! Great memory.');
      if(memoryState.pairs===6)complete(`🏆 You found all pairs in ${memoryState.moves} moves!`);
    }else{
      memoryState.lock=true;setFeedback('Not a match. Try to remember where they are.');
      window.setTimeout(()=>{
        [first,card].forEach(c=>{c.shown=false;const el=content.querySelector(`[data-card="${c.id}"]`);if(el){el.textContent='✦';el.classList.remove('revealed');}});
        memoryState.first=null;memoryState.lock=false;
      },750);
    }
  }

  // 05 — Picture Puzzle (swap any two tiles)
  const puzzleImage = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#a7ddff"/><stop offset="1" stop-color="#d5c7ff"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="232" cy="55" r="28" fill="#ffe18a"/><path d="M0 210 Q65 135 125 215 T250 190 T330 220 V300 H0" fill="#85c9a6"/><path d="M0 247 Q75 190 142 250 T300 232 V300 H0" fill="#4f9d8b"/><rect x="115" y="125" width="72" height="90" rx="12" fill="#fff4dc"/><path d="M102 133 L151 86 L201 133Z" fill="#ed8a80"/><rect x="140" y="170" width="23" height="45" rx="7" fill="#8aafe7"/><circle cx="151" cy="148" r="15" fill="#8ac7ed"/><path d="M45 75 Q60 40 75 75 Q90 110 105 75" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>`);
  function startPuzzle(title, desc, category) {
    puzzleTiles=shuffle([0,1,2,3,4,5,6,7,8]);puzzleSelected=null;
    if(puzzleTiles.every((v,i)=>v===i))puzzleTiles=shuffle(puzzleTiles);
    frame(title, desc, category, `${toolbar('SWAP TILES TO COMPLETE THE SCENE')}
      <div class="puzzle-grid">${puzzleTiles.map((tile,i)=>puzzleTile(tile,i)).join('')}</div>
      <p id="feedback" class="feedback">Tap one tile, then tap another tile to swap them.</p><div id="success" class="success" hidden></div>`);
  }
  function puzzleTile(tile,index){
    const x=tile%3,y=Math.floor(tile/3);
    const blank=tile===8;
    return `<button type="button" class="puzzle-tile${blank?' blank':''}" data-tile-index="${index}" aria-label="Puzzle tile ${index+1}" style="${blank?'':`background-image:url('${puzzleImage}');background-size:300% 300%;background-position:${x*50}% ${y*50}%`}"></button>`;
  }
  function renderPuzzle(){
    const box=content.querySelector('.puzzle-grid');
    box.innerHTML=puzzleTiles.map((tile,i)=>puzzleTile(tile,i)).join('');
    if(puzzleSelected!==null){const el=box.querySelector(`[data-tile-index="${puzzleSelected}"]`);if(el)el.classList.add('selected');}
  }
  function clickPuzzle(event){
    const tile=event.target.closest('[data-tile-index]');if(!tile)return;
    const index=Number(tile.dataset.tileIndex);
    if(puzzleSelected===null){puzzleSelected=index;tile.classList.add('selected');setFeedback('Now select the tile you want to swap with.');return;}
    if(puzzleSelected===index){puzzleSelected=null;renderPuzzle();setFeedback('Selection cleared. Choose a tile.');return;}
    [puzzleTiles[puzzleSelected],puzzleTiles[index]]=[puzzleTiles[index],puzzleTiles[puzzleSelected]];
    puzzleSelected=null;renderPuzzle();
    if(puzzleTiles.every((v,i)=>v===i)){setFeedback('Picture restored!');complete('🧩 Brilliant! You solved the picture puzzle.');}
    else setFeedback('Good move! Keep putting the picture together.');
  }

  // 06 — Pattern Quest
  const patterns=[
    {seq:['🔵','🟣','🔵','🟣','🔵'],answer:'🟣',opts:['🟣','🟡','🔴']},
    {seq:['⭐','⭐','🌙','⭐','⭐'],answer:'🌙',opts:['☀️','🌙','⭐']},
    {seq:['🍎','🍌','🍎','🍌','🍎'],answer:'🍌',opts:['🍌','🍇','🍎']},
    {seq:['🔺','🔺','🟢','🔺','🔺'],answer:'🟢',opts:['🔺','🟢','🟦']},
    {seq:['🐟','🐠','🐠','🐟','🐠','🐠'],answer:'🐟',opts:['🐠','🐟','🐬']}
  ];
  function startPattern(title,desc,category){
    const q=patterns[patternRound%patterns.length];
    frame(title,desc,category,`${toolbar(`CHALLENGE ${patternRound+1} / 5`)}
      <div class="question-box"><div class="question-title">WHAT COMES NEXT?</div><div class="sequence">${q.seq.map(v=>`<span>${v}</span>`).join('')}<span class="missing">?</span></div></div>
      <div class="control-row">${q.opts.map(v=>`<button type="button" class="choice-btn" data-pattern="${v}">${v}</button>`).join('')}</div>
      <p id="feedback" class="feedback">Study the sequence and choose the missing item.</p><div class="progress"><span id="progressFill" style="width:${patternRound/5*100}%"></span></div><div id="success" class="success" hidden></div>`);
  }
  function clickPattern(event){
    const btn=event.target.closest('[data-pattern]');if(!btn)return;
    const q=patterns[patternRound%patterns.length];
    if(btn.dataset.pattern!==q.answer){setFeedback('Not quite. Look at the repeating pattern again.');return;}
    patternRound++;
    if(patternRound>=5){complete('🌟 You completed all 5 pattern challenges!');setFeedback('Perfect pattern spotting!');return;}
    setFeedback('Correct answer! Next challenge…');startPattern(...games.pattern);
  }

  // 07 — Find the Odd One
  const oddSets=[['🍓','🍓','🍓','🍋'],['🐱','🐱','🐶','🐱'],['🌼','🌼','🌻','🌼'],['🚗','🚕','🚗','🚗'],['🌙','⭐','🌙','🌙']];
  function startOdd(title,desc,category){
    const oddAnswers = [3, 2, 2, 1, 1];
    const set=oddSets[oddRound%oddSets.length],oddIndex=oddAnswers[oddRound%oddAnswers.length];
    frame(title,desc,category,`${toolbar(`ROUND ${oddRound+1} / 5`)}
      <div class="question-box"><div class="question-title">WHICH ONE IS DIFFERENT?</div><div class="odd-grid">${set.map((v,i)=>`<button type="button" class="odd-item" data-odd="${i}">${v}</button>`).join('')}</div></div>
      <p id="feedback" class="feedback">Tap the one that is different from the others.</p><div class="progress"><span id="progressFill" style="width:${oddRound/5*100}%"></span></div><div id="success" class="success" hidden></div>`);
    content.dataset.oddIndex=String(oddIndex);
  }
  function clickOdd(event){
    const btn=event.target.closest('[data-odd]');if(!btn)return;
    if(Number(btn.dataset.odd)!==Number(content.dataset.oddIndex)){setFeedback('Look carefully. Which picture is not like the others?');return;}
    oddRound++;
    if(oddRound>=5){complete('👀 Amazing eyes! You found all five odd ones.');setFeedback('Every round solved!');return;}
    setFeedback('You found it! Here comes the next round.');startOdd(...games.odd);
  }

  // 08 — Count & Choose
  const countItems=['🐠','⭐','🍎','🦋','🌸','🐞'];
  function startCount(title,desc,category){
    const amount=[4,6,3,5,2][countRound%5],symbol=countItems[countRound%countItems.length];
    const distractors=shuffle([1,2,3,4,5,6,7,8,9].filter(n=>n!==amount)).slice(0,2);
    const options=shuffle([amount,...distractors]);
    frame(title,desc,category,`${toolbar(`LEVEL ${countRound+1} / 5`)}
      <div class="question-box"><div class="question-title">HOW MANY DO YOU SEE?</div><div class="object-count">${Array.from({length:amount},()=>symbol).join(' ')}</div></div>
      <div class="control-row">${options.map(n=>`<button type="button" class="choice-btn" data-count="${n}">${n}</button>`).join('')}</div>
      <p id="feedback" class="feedback">Count each picture, then choose your answer.</p><div class="progress"><span id="progressFill" style="width:${countRound/5*100}%"></span></div><div id="success" class="success" hidden></div>`);
    content.dataset.countAnswer=String(amount);
  }
  function clickCount(event){
    const btn=event.target.closest('[data-count]');if(!btn)return;
    if(btn.dataset.count!==content.dataset.countAnswer){setFeedback('Try again. Count slowly, one by one.');return;}
    countRound++;
    if(countRound>=5){complete('🔢 Fantastic counting! You finished all levels.');setFeedback('All answers correct!');return;}
    setFeedback('Correct! Ready for the next count?');startCount(...games.count);
  }

  // 09 — Little Maze
  function startMaze(title,desc,category){
    mazePos=[0,0];mazeMoves=0;
    frame(title,desc,category,`${toolbar('FIND THE STAR · USE THE ARROWS')}
      <div id="mazeGrid" class="maze-wrap">${renderMaze()}</div>
      <p id="feedback" class="feedback">Use the arrow buttons or your keyboard arrows.</p>
      <div class="maze-controls"><button class="up" type="button" data-move="up" aria-label="Move up">↑</button><button class="left" type="button" data-move="left" aria-label="Move left">←</button><button class="down" type="button" data-move="down" aria-label="Move down">↓</button><button class="right" type="button" data-move="right" aria-label="Move right">→</button></div>
      <div class="play-toolbar"><span id="mazeMoves">Moves: 0</span><span>START ⟶ ⭐ FINISH</span></div><div id="success" class="success" hidden></div>`);
  }
  function renderMaze(){
    let out='';
    for(let r=0;r<7;r++)for(let c=0;c<7;c++){
      const wall=mazeMap[r][c]===1,player=mazePos[0]===r&&mazePos[1]===c,goal=r===6&&c===6;
      out+=`<div class="maze-cell${wall?' wall':''}${player?' player':''}${goal?' goal':''}">${player?'🧙':goal?'⭐':''}</div>`;
    }
    return out;
  }
  function moveMaze(direction){
    const [r,c]=mazePos;let nr=r,nc=c;
    if(direction==='up')nr--;if(direction==='down')nr++;if(direction==='left')nc--;if(direction==='right')nc++;
    if(nr<0||nr>6||nc<0||nc>6||mazeMap[nr][nc]===1){setFeedback('That path is blocked. Try another way.');return;}
    mazePos=[nr,nc];mazeMoves++;
    $('mazeGrid').innerHTML=renderMaze();$('mazeMoves').textContent=`Moves: ${mazeMoves}`;
    if(nr===6&&nc===6){setFeedback('You found the star!');complete(`🏆 Maze complete in ${mazeMoves} moves!`);}
    else setFeedback('Nice move! Keep going to reach the star.');
  }
  function clickMaze(event){const button=event.target.closest('[data-move]');if(button)moveMaze(button.dataset.move);}
  document.addEventListener('keydown',event=>{
    if(activeGame!=='maze'||$('gameView').hidden)return;
    const map={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
    if(map[event.key]){event.preventDefault();moveMaze(map[event.key]);}
  });

  // Initial ready state.
  $('homeView').hidden=false;
  $('gameView').hidden=true;
})();