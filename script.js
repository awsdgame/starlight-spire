// Starlight Spire - a simple platformer game
// Player jumps between platforms, avoiding falling off the screen.
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;

    // Camera tracks player height (meters)
    let cameraY = 0; // world offset upward
    let scoreHeight = 0; // max height reached in pixels

    const ui = document.getElementById('ui');

    const gravity = 0.5;
    const friction = 0.85;

    const player = {
      x: W/2, y: H-80, vx:0, vy:0, r:14, onGround:false, lives:3
    };

    // Platform definition
    function makePlatform(x, y, w, moving=false, dir=1, speed=1, collapseDelay=2000){
      return { x, y, w, h:10, moving, dir, speed, collapseDelay, touched:false, alive:true, t:0 };
    }

    let platforms = [];

    function spawnInitial(){
      platforms = [];
      // ground ledge
      platforms.push(makePlatform(W/2-120, H-40, 240, false));
      // scatter upwards
      let y = H-120;
      for(let i=0;i<18;i++){
        const w = 80 + Math.random()*120;
        const x = Math.random()*(W-w);
        const moving = Math.random()<0.35;
        const dir = Math.random()<0.5?-1:1;
        const speed = moving ? (0.5 + Math.random()*1.5) : 0;
        const delay = 1200 + Math.random()*2400;
        platforms.push(makePlatform(x, y, w, moving, dir, speed, delay));
        y -= 60 + Math.random()*60;
      }
    }

    function spawnAbove(topY){
      // ensure enough platforms above current top
      let maxY = Math.min(...platforms.filter(p=>p.alive).map(p=>p.y));
      while(maxY > topY - 600){
        const w = 70 + Math.random()*130;
        const x = Math.random()*(W-w);
        const moving = Math.random()<0.4;
        const dir = Math.random()<0.5?-1:1;
        const speed = moving ? (0.7 + Math.random()*1.8) : 0;
        const delay = 1000 + Math.random()*2600;
        const y = maxY - (50 + Math.random()*70);
        platforms.push(makePlatform(x, y, w, moving, dir, speed, delay));
        maxY = y;
      }
    }

    const keys = new Set();
    addEventListener('keydown', e=>{ if(['ArrowLeft','ArrowRight','ArrowUp',' '].includes(e.key)){ e.preventDefault(); } keys.add(e.key); });
    addEventListener('keyup', e=> keys.delete(e.key));

    function update(){
      // Horizontal input
      const left = keys.has('ArrowLeft');
      const right = keys.has('ArrowRight');
      if(left) player.vx -= 0.6; if(right) player.vx += 0.6; player.vx *= friction; if(Math.abs(player.vx)<0.05) player.vx=0;

      // Jump
      const jumpPressed = keys.has('ArrowUp') || keys.has(' ');
      if(jumpPressed && player.onGround){ player.vy = -10.5; player.onGround=false; }

      // Gravity
      player.vy += gravity;

      // Integrate
      player.x += player.vx;
      player.y += player.vy;

      // Wrap horizontally
      if(player.x < -player.r) player.x = W + player.r;
      if(player.x > W + player.r) player.x = -player.r;

      // Platform motion & collapsing
      const worldTop = cameraY - 1000; // threshold to keep generating above
      spawnAbove(worldTop);

      player.onGround = false;
      for(const p of platforms){
        if(!p.alive) continue;
        if(p.moving){
          p.x += p.dir * p.speed;
          if(p.x <= 0 || p.x + p.w >= W) p.dir *= -1;
        }
        // Collapse timer after touched
        if(p.touched){
          p.t += 16; // approx ms per frame
          if(p.t > p.collapseDelay){ p.alive = false; }
        }
        // Collision (AABB with top only)
        const withinX = player.x > p.x- player.r && player.x < p.x + p.w + player.r;
        const crossingDown = (player.vy >=0) && (player.y + player.r > p.y) && (player.y + player.r < p.y + 10) ;
        if(withinX && crossingDown){
          player.y = p.y - player.r;
          player.vy = 0;
          player.onGround = true;
          if(!p.touched){ p.touched=true; }
        }
      }

      // Remove collapsed or far-below platforms
      platforms = platforms.filter(p=> p.alive && p.y > cameraY - 800);

      // Camera follows player up
      const targetCam = Math.min(cameraY, player.y - H*0.45);
      cameraY = targetCam; // camera never moves down (keeps rising challenge)

      // Track height (score)
      scoreHeight = Math.max(scoreHeight, (H - (player.y - cameraY)) + (cameraY));

      // Death if falls below screen
      if(player.y - cameraY > H + 100){
        player.lives--;
        if(player.lives<=0){ return gameOver(); }
        // respawn on nearest platform above camera
        const safe = platforms.filter(p=>p.alive && p.y > cameraY && p.y < cameraY + H-100).sort((a,b)=>a.y-b.y)[0];
        player.x = safe ? (safe.x + safe.w/2) : W/2;
        player.y = safe ? (safe.y - player.r - 2) : cameraY + H/2;
        player.vx = 0; player.vy = 0; player.onGround=true;
      }

      draw();
      requestAnimationFrame(update);
    }

    function draw(){
      ctx.clearRect(0,0,W,H);
      // starfield parallax
      ctx.save();
      ctx.fillStyle = '#0b0b16';
      ctx.fillRect(0,0,W,H);
      ctx.globalAlpha = .6;
      for(let i=0;i<80;i++){
        const sx = (i*57)%W;
        const sy = ((i*131)%1200) - (cameraY*0.2 % 1200);
        ctx.fillStyle = i%7? '#9fd' : '#def';
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.restore();

      // Platforms
      for(const p of platforms){
        if(!p.alive) continue;
        const y = p.y - cameraY;
        if(y < -20 || y > H+20) continue;
        const age = p.touched ? Math.min(1, p.t / p.collapseDelay) : 0;
        ctx.fillStyle = `rgba(${80+Math.floor(120*age)}, ${120-Math.floor(60*age)}, 220, 1)`;
        ctx.fillRect(p.x, y, p.w, p.h);
      }

      // Player
      ctx.save();
      ctx.translate(0, -cameraY);
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.r, 0, Math.PI*2);
      const glow = ctx.createRadialGradient(player.x, player.y, 4, player.x, player.y, 28);
      glow.addColorStop(0,'#bff'); glow.addColorStop(1,'rgba(180,220,255,0)');
      ctx.fillStyle = '#9ff';
      ctx.fill();
      ctx.fillStyle = glow; ctx.fill();
      ctx.restore();

      // UI
      const meters = Math.floor((-cameraY)/3); // rough pixel->meter scale
      ui.textContent = `Height: ${Math.max(0, meters)} m  |  Lives: ${player.lives}`;
    }

    function gameOver(){
      alert(`Game Over! Height reached: ${Math.floor((-cameraY)/3)} m`);
      location.reload();
    }

    spawnInitial();
    update();

