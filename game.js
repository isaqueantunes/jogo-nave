// Aguardar o DOM carregar completamente
document.addEventListener('DOMContentLoaded', function() {
    // ----- CANVAS -----
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    
    // ----- ÁUDIO -----
    const backgroundMusic = document.getElementById('starWarsTheme');
    let isMusicPlaying = false;
    
    // Função para iniciar a música
    function startMusic() {
        if (backgroundMusic && !isMusicPlaying) {
            backgroundMusic.volume = 0.5;
            backgroundMusic.play().then(() => {
                isMusicPlaying = true;
                console.log("Música tema iniciada!");
            }).catch(error => {
                console.log("Erro ao reproduzir áudio:", error);
            });
        }
    }
    
    // Função para parar a música
    function stopMusic() {
        if (backgroundMusic && isMusicPlaying) {
            backgroundMusic.pause();
            backgroundMusic.currentTime = 0;
            isMusicPlaying = false;
        }
    }
    
    // ----- DIMENSÕES -----
    const W = 800, H = 600;
    
    // ============================================
    // CONFIGURAÇÃO DE IMAGENS - ALTERE AQUI!
    // ============================================
    // Se suas imagens estão na pasta "src/images/", use:
    // const PLAYER_IMAGE_PATH = "src/images/nave.png";
    // const ENEMY_IMAGE_PATH = "src/images/inimigo.png";
    //
    // Se estão na mesma pasta do jogo, use:
    // const PLAYER_IMAGE_PATH = "nave.png";
    // 
    // Deixe como null para usar o desenho padrão
    
    const PLAYER_IMAGE_PATH = "src/images/nave principal.png";  // Exemplo: "nave.png"
    const ENEMY_IMAGE_PATH = "src/images/inimigo principal.png";    // Exemplo: "inimigo.png"
    
    const PLAYER_IMG_WIDTH = 50;
    const PLAYER_IMG_HEIGHT = 50;
    const ENEMY_IMG_WIDTH = 45;
    const ENEMY_IMG_HEIGHT = 45;
    // ============================================
    
    // ----- IMAGENS DO JOGO -----
    let playerImage = null;
    let enemyImage = null;
    let imagesLoaded = false;
    
    function loadImages() {
        return new Promise((resolve) => {
            let loadedCount = 0;
            let totalImages = 0;
            
            function imageLoaded() {
                loadedCount++;
                if (loadedCount === totalImages) {
                    imagesLoaded = true;
                    console.log("Todas as imagens foram carregadas!");
                    resolve();
                }
            }
            
            if (PLAYER_IMAGE_PATH) {
                totalImages++;
                playerImage = new Image();
                playerImage.onload = imageLoaded;
                playerImage.onerror = () => {
                    console.error("Erro ao carregar imagem do jogador:", PLAYER_IMAGE_PATH);
                    playerImage = null;
                    imageLoaded();
                };
                playerImage.src = PLAYER_IMAGE_PATH;
            }
            
            if (ENEMY_IMAGE_PATH) {
                totalImages++;
                enemyImage = new Image();
                enemyImage.onload = imageLoaded;
                enemyImage.onerror = () => {
                    console.error("Erro ao carregar imagem do inimigo:", ENEMY_IMAGE_PATH);
                    enemyImage = null;
                    imageLoaded();
                };
                enemyImage.src = ENEMY_IMAGE_PATH;
            }
            
            if (totalImages === 0) {
                imagesLoaded = true;
                resolve();
            }
        });
    }
    
    function useCustomPlayerImage() {
        return playerImage && playerImage.complete && playerImage.naturalWidth > 0;
    }
    
    function useCustomEnemyImage() {
        return enemyImage && enemyImage.complete && enemyImage.naturalWidth > 0;
    }
    
    // ----- JOGADOR (TIE Fighter) -----
    const player = {
        x: W/2,
        y: H - 70,
        width: PLAYER_IMG_WIDTH,
        height: PLAYER_IMG_HEIGHT,
        radius: 22,
        lives: 3,
        invincibleFrames: 0,
        speed: 7
    };
    
    // ----- PROJÉTEIS -----
    let bullets = [];
    const BULLET_SPEED = -9;
    const BULLET_COOLDOWN_MAX = 8;
    let bulletCooldown = 0;
    
    // ----- INIMIGOS -----
    let enemies = [];
    let enemySpawnCounter = 0;
    let enemySpawnDelay = 35;
    
    let score = 0;
    let particles = [];
    
    const keys = {
        ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false,
        w: false, s: false, a: false, d: false
    };
    let spacePressed = false;
    let mouseClickFlag = false;
    
    let screenShake = 0;
    let gameRunning = false;
    let animationId = null;
    let hyperSpaceEffect = 0;
    
    function updateUI() {
        document.getElementById('scoreValue').innerText = score;
        let fighters = '';
        for(let i=0; i<player.lives; i++) fighters += '⚡ ';
        if(player.lives === 0) fighters = '💀';
        document.getElementById('livesValue').innerHTML = fighters || '☠️';
    }
    
    function resetGame() {
        gameRunning = true;
        score = 0;
        player.lives = 3;
        player.x = W/2;
        player.y = H - 70;
        player.invincibleFrames = 0;
        bullets = [];
        enemies = [];
        particles = [];
        bulletCooldown = 0;
        enemySpawnCounter = 8;
        screenShake = 0;
        hyperSpaceEffect = 0;
        updateUI();
        
        const overlay = document.getElementById('overlayMenu');
        overlay.classList.add('hidden');
        
        // Iniciar música quando o jogo começar
        startMusic();
    }
    
    function gameOver() {
        gameRunning = false;
        stopMusic();
        
        // Limpar todas as partículas
        particles = [];
        
        const overlay = document.getElementById('overlayMenu');
        overlay.classList.remove('hidden');
        const titleDiv = document.querySelector('#overlayMenu .title');
        const subDiv = document.querySelector('#overlayMenu .subtitle');
        titleDiv.innerHTML = ' DERROTA IMPERIAL ';
        subDiv.innerHTML = `PONTUAÇÃO: ${score}  |  O IMPÉRIO VINGARÁ`;
        if (animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }
    }
    
    function spawnEnemy() {
        const randX = 30 + Math.random() * (W - 60);
        let hp = 1;
        let points = 10;
        let size = ENEMY_IMG_WIDTH;
        
        if (Math.random() < 0.15) {
            hp = 2;
            points = 25;
            size = ENEMY_IMG_WIDTH + 10;
        }
        
        enemies.push({
            x: randX,
            y: -40,
            width: size,
            height: ENEMY_IMG_HEIGHT,
            radius: size/2,
            hp: hp,
            maxHp: hp,
            points: points,
            speedY: 2.2 + Math.random() * 2.2,
            type: Math.random() > 0.7 ? "xwing" : "awing"
        });
    }
    
    function addExplosion(px, py, color = '#ff6600') {
        for(let i=0; i<20; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 7;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            particles.push({
                x: px, y: py, vx: vx, vy: vy,
                life: 0.8,
                size: 3 + Math.random() * 7,
                color: color
            });
        }
        screenShake = 8;
    }
    
    function damagePlayer() {
        if(player.invincibleFrames <= 0 && gameRunning) {
            player.lives--;
            updateUI();
            if(player.lives <= 0) {
                addExplosion(player.x, player.y, '#ff4444');
                gameOver();
                return;
            }
            player.invincibleFrames = 60;
            screenShake = 15;
            addExplosion(player.x, player.y, '#ffaa00');
        }
    }
    
    function updateParticles() {
        for(let i=0; i<particles.length; i++) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.025;
            if(p.life <= 0 || p.y > H+50 || p.x < -50 || p.x > W+50) {
                particles.splice(i,1);
                i--;
            }
        }
    }
    
    // Desenhar TIE Fighter (Jogador)
    function drawPlayer() {
        let alpha = 1;
        if(player.invincibleFrames > 0 && (Math.floor(Date.now()/50) % 3 === 0)) {
            alpha = 0.5;
        }
        ctx.save();
        if(alpha !== 1) ctx.globalAlpha = alpha;
        
        if(useCustomPlayerImage()) {
            ctx.drawImage(playerImage, 
                player.x - player.width/2, 
                player.y - player.height/2, 
                player.width, 
                player.height
            );
        } else {
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ffd700';
            
            ctx.fillStyle = '#4a4a4a';
            ctx.beginPath();
            ctx.moveTo(player.x - 20, player.y - 10);
            ctx.lineTo(player.x - 25, player.y);
            ctx.lineTo(player.x - 20, player.y + 10);
            ctx.lineTo(player.x, player.y + 15);
            ctx.lineTo(player.x + 20, player.y + 10);
            ctx.lineTo(player.x + 25, player.y);
            ctx.lineTo(player.x + 20, player.y - 10);
            ctx.lineTo(player.x, player.y - 15);
            ctx.fill();
            
            ctx.fillStyle = '#666666';
            ctx.beginPath();
            ctx.arc(player.x, player.y, 12, 0, Math.PI*2);
            ctx.fill();
            
            ctx.fillStyle = '#ffd700';
            ctx.beginPath();
            ctx.arc(player.x, player.y, 5, 0, Math.PI*2);
            ctx.fill();
            
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(player.x - 2, player.y - 2, 1.5, 0, Math.PI*2);
            ctx.fill();
        }
        ctx.restore();
    }
    
    // Desenhar Inimigos (X-Wing / A-Wing)
    function drawEnemy(e) {
        ctx.save();
        if(useCustomEnemyImage()) {
            ctx.drawImage(enemyImage, 
                e.x - e.width/2, 
                e.y - e.height/2, 
                e.width, 
                e.height
            );
        } else {
            ctx.shadowBlur = 6;
            ctx.shadowColor = '#ff4444';
            
            if(e.type === "xwing" || e.hp === 2) {
                ctx.fillStyle = '#8B7355';
                ctx.beginPath();
                ctx.moveTo(e.x - 15, e.y - 8);
                ctx.lineTo(e.x - 8, e.y - 15);
                ctx.lineTo(e.x, e.y - 10);
                ctx.lineTo(e.x + 8, e.y - 15);
                ctx.lineTo(e.x + 15, e.y - 8);
                ctx.lineTo(e.x + 12, e.y);
                ctx.lineTo(e.x + 15, e.y + 8);
                ctx.lineTo(e.x + 8, e.y + 15);
                ctx.lineTo(e.x, e.y + 10);
                ctx.lineTo(e.x - 8, e.y + 15);
                ctx.lineTo(e.x - 15, e.y + 8);
                ctx.lineTo(e.x - 12, e.y);
                ctx.fill();
                
                ctx.fillStyle = '#ff4444';
                ctx.fillRect(e.x - 12, e.y - 2, 24, 4);
            } else {
                ctx.fillStyle = '#8B6914';
                ctx.beginPath();
                ctx.moveTo(e.x, e.y - 12);
                ctx.lineTo(e.x + 14, e.y + 6);
                ctx.lineTo(e.x + 6, e.y + 6);
                ctx.lineTo(e.x + 6, e.y + 12);
                ctx.lineTo(e.x, e.y + 8);
                ctx.lineTo(e.x - 6, e.y + 12);
                ctx.lineTo(e.x - 6, e.y + 6);
                ctx.lineTo(e.x - 14, e.y + 6);
                ctx.fill();
                
                ctx.fillStyle = '#ff6666';
                ctx.beginPath();
                ctx.arc(e.x, e.y, 6, 0, Math.PI*2);
                ctx.fill();
            }
        }
        
        if(e.maxHp > 1) {
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(e.x - 20, e.y - e.height/2 - 10, 40 * (e.hp/e.maxHp), 5);
            ctx.strokeStyle = '#ff4444';
            ctx.strokeRect(e.x - 20, e.y - e.height/2 - 10, 40, 5);
        }
        ctx.restore();
    }
    
    function drawBullet(b) {
        ctx.fillStyle = '#ff4444';
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#ff0000';
        ctx.fillRect(b.x-3, b.y-8, 6, 16);
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(b.x-1.5, b.y-12, 3, 8);
    }
    
    let stars = [];
    for(let i=0; i<250; i++) {
        stars.push({
            x: Math.random() * W,
            y: Math.random() * H,
            size: 1 + Math.random() * 3,
            speed: 0.5 + Math.random() * 3,
            twinkle: Math.random() * Math.PI * 2
        });
    }
    
    function drawBackground() {
        ctx.fillStyle = '#000008';
        ctx.fillRect(0, 0, W, H);
        
        if(hyperSpaceEffect > 0) {
            ctx.fillStyle = `rgba(255, 215, 0, ${hyperSpaceEffect * 0.1})`;
            ctx.fillRect(0, 0, W, H);
            hyperSpaceEffect--;
        }
        
        for(let s of stars) {
            const brightness = 150 + Math.sin(Date.now() * 0.003 + s.twinkle) * 105;
            ctx.fillStyle = `rgb(255, 255, ${brightness})`;
            ctx.fillRect(s.x, s.y, s.size, s.size);
            s.y += s.speed;
            if(s.y > H) s.y = 0;
        }
        
        // Removidas as nebulosas
        
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 0.3;
        ctx.globalAlpha = 0.2;
        for(let i = 0; i < W; i+=50){
            ctx.beginPath();
            ctx.moveTo(i,0);
            ctx.lineTo(i,H);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0,i%H);
            ctx.lineTo(W,i%H);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }
    
    function applyShake() {
        let dx = 0, dy = 0;
        if(screenShake > 0) {
            dx = (Math.random() - 0.5) * screenShake;
            dy = (Math.random() - 0.5) * (screenShake/2);
            screenShake -= 0.5;
            if(screenShake < 0) screenShake = 0;
        }
        ctx.translate(dx, dy);
    }
    
    function updatePlayerMovement() {
        let moveX = 0, moveY = 0;
        
        if(keys.ArrowLeft || keys.a) moveX = -1;
        if(keys.ArrowRight || keys.d) moveX = 1;
        if(keys.ArrowUp || keys.w) moveY = -1;
        if(keys.ArrowDown || keys.s) moveY = 1;
        
        if(moveX !== 0 || moveY !== 0) {
            const len = Math.hypot(moveX, moveY);
            moveX /= len;
            moveY /= len;
        }
        
        let newX = player.x + moveX * player.speed;
        let newY = player.y + moveY * player.speed;
        
        newX = Math.min(Math.max(newX, 35), W - 35);
        newY = Math.min(Math.max(newY, 50), H - 40);
        
        player.x = newX;
        player.y = newY;
    }
    
    function updateGame() {
        if(!gameRunning) return;
        
        updatePlayerMovement();
        
        if(bulletCooldown > 0) bulletCooldown--;
        
        if((spacePressed || mouseClickFlag) && bulletCooldown === 0 && gameRunning) {
            bullets.push({
                x: player.x,
                y: player.y - 25
            });
            bulletCooldown = BULLET_COOLDOWN_MAX;
            mouseClickFlag = false;
            screenShake = 2;
        }
        
        for(let i=0; i<bullets.length; i++) {
            bullets[i].y += BULLET_SPEED;
            if(bullets[i].y + 10 < 0 || bullets[i].y > H) {
                bullets.splice(i,1);
                i--;
            }
        }
        
        if(enemySpawnCounter <= 0 && gameRunning) {
            spawnEnemy();
            enemySpawnCounter = enemySpawnDelay;
            enemySpawnDelay = Math.max(18, 40 - Math.floor(score / 250));
        } else {
            enemySpawnCounter--;
        }
        
        for(let i=0; i<enemies.length; i++) {
            const e = enemies[i];
            e.y += e.speedY;
            if(e.y + e.height/2 > H + 60) {
                enemies.splice(i,1);
                i--;
                continue;
            }
            
            const dxP = player.x - e.x;
            const dyP = player.y - e.y;
            const dist = Math.sqrt(dxP*dxP + dyP*dyP);
            if(dist < player.radius + e.radius && player.invincibleFrames <= 0 && gameRunning) {
                damagePlayer();
                e.hp--;
                if(e.hp <= 0) {
                    addExplosion(e.x, e.y, '#ffaa44');
                    score += e.points;
                    updateUI();
                    enemies.splice(i,1);
                    i--;
                    hyperSpaceEffect = 10;
                }
            }
        }
        
        for(let i=0; i<bullets.length; i++) {
            const b = bullets[i];
            for(let j=0; j<enemies.length; j++) {
                const e = enemies[j];
                const dx = b.x - e.x;
                const dy = b.y - e.y;
                if(Math.abs(dx) < e.width/2 + 5 && Math.abs(dy) < e.height/2 + 8) {
                    bullets.splice(i,1);
                    e.hp--;
                    if(e.hp <= 0) {
                        addExplosion(e.x, e.y, '#ffaa44');
                        score += e.points;
                        updateUI();
                        enemies.splice(j,1);
                        hyperSpaceEffect = 5;
                    }
                    i--;
                    break;
                }
            }
        }
        
        if(player.invincibleFrames > 0) player.invincibleFrames--;
        updateParticles();
    }
    
    function draw() {
        drawBackground();
        for(let e of enemies) drawEnemy(e);
        for(let b of bullets) drawBullet(b);
        for(let p of particles) {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.life;
            ctx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
        }
        ctx.globalAlpha = 1;
        drawPlayer();
    }
    
    function gameLoop() {
        if(!gameRunning) {
            if(animationId) {
                cancelAnimationFrame(animationId);
                animationId = null;
            }
            return;
        }
        
        updateGame();
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        applyShake();
        draw();
        ctx.restore();
        
        animationId = requestAnimationFrame(gameLoop);
    }
    
    function startGame() {
        if(animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }
        resetGame();
        gameRunning = true;
        animationId = requestAnimationFrame(gameLoop);
    }
    
    function handleKeyDown(e) {
        const key = e.key;
        if(keys.hasOwnProperty(key)) {
            keys[key] = true;
            e.preventDefault();
        }
        if(key === ' ' || key === 'Space') {
            e.preventDefault();
            spacePressed = true;
            mouseClickFlag = true;
        }
    }
    
    function handleKeyUp(e) {
        const key = e.key;
        if(keys.hasOwnProperty(key)) {
            keys[key] = false;
            e.preventDefault();
        }
        if(key === ' ' || key === 'Space') {
            spacePressed = false;
        }
    }
    
    function handleMouseClick(e) {
        if(!gameRunning) return;
        e.preventDefault();
        mouseClickFlag = true;
    }
    
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    canvas.addEventListener('click', handleMouseClick);
    
    const startBtn = document.getElementById('startButton');
    startBtn.addEventListener('click', () => {
        startGame();
    });
    
    async function init() {
        await loadImages();
        drawBackground();
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';
        ctx.fillText("TIE FIGHTER READY", W/2, H/2);
        ctx.textAlign = 'left';
    }
    
    init();
});