# 球出道 · 美术与音效

## 角色连续动画的清晰度与复用

橙龙的 [dragonPoses 与 dragonClips](live/dragon-sprites.mjs) 共用蓄力、直拳、收拳和防守动作。原稿直接绘入 1152 × 1152 画布，保留原立牌材质和鬃毛颤动。高星共用姿势，按星级调整服色和特效。白手套统一五指，逐帧核对拇指与其余四指的关系，握拳和合掌时允许自然遮挡。旧版手臂仅用于静态回退和二维模式。

藤歌儿的 [ramPoses 与 ramClips](live/ram-sprites.mjs) 使用 7 张 1536 × 1024 透明原稿，共 14 个姿势。直接裁到 1152 × 1152 画布，沿用原立牌材质、金角扫光和胡须颤动。开嗓与返场共用吸气和收势。金色音符沿嘴部锚点发出，喊拍跟随拳击命中记录，接唱按右声道开口。高星共用原动作，衣料换红色或银白色，红绸和白羽沿用原效果。

瓜保熟的 [melonPoses 与 melonClips](live/melon-sprites.mjs) 共用 10 张 1536 × 1024 双姿势透明原稿。按鞋底对齐后直接绘入 1152 × 1152 画布，沿用原立牌材质。待机与吐籽都保留瓜瓣，绝招与听声辨瓜共用两次敲瓜，救场和拍秤复用托瓜或推掌。瓜籽和飞瓜从出手帧锚点飞出。高星沿用同一套动作，制服换红色或金色，飞瓜和特效沿用原星级，静态原画不变。

马抱锅的 [horsePoses 与 horseClips](live/horse-sprites.mjs) 用 20 个空手姿势组成 76 个帧位。每张 1536 × 1024 原稿放两个姿势，使用 1152 × 1152 画布与原立牌材质。图鉴保留持锅立绘。实战与试招共用站姿、挥鞭、画圆和推掌。逐帧对齐左右腕点，电鞭、太极和紫电篮球由原战报控制。五连复读按歌瓶的喊声套用五连鞭，反伤中断后只收招。星级共用动作，通过衣料换色和蓝白闪电、金色八卦区分高星。

赛博主唱的 [vocalPoses 与 vocalClips](live/vocal-sprites.mjs) 以 20 个姿势覆盖 46 个帧位。每张 1536 × 1024 透明原稿有两个姿势，使用 1152 × 1152 动态画布和原立牌材质。起拍、吸气、握麦、举麦与收势跨招式引用。逐帧登记麦头和面罩中心，让音浪、耳罩与耳翼跟随动作。绝招双手握麦，救场把麦递向观众，合拍保留搭档的三连和传球时序。星级共用动作，以青色耳罩、玫红金边耳翼及原有星级特效区分二、三星，静态立绘保持原图。

鸡皇的 [kingPoses 与 kingClips](live/emperor-sprites.mjs) 用 34 个独立姿势覆盖 54 个帧位。待机六帧，普攻、绝招、救场和三组合拍各八帧。站姿、举杖、下蹲和摊掌等动作跨招式共用。每张 1536 × 1024 透明原稿容纳两个姿势，按轮廓分别裁切，用 1152 × 1152 画布和原立牌材质绘制。普攻蓄力光圈跟随杖顶，抛出后只保留空杖座和飞行中的金蛋，收招后恢复。修改普攻姿势时同步核对蛋心和杖座遮罩。

制作前先按动作拆出姿势清单，核对现有图集的持球状态、手势、受力脚和朝向。能复用的待机、起手、举手、落地和收招直接引用已有姿势，只生成缺失的姿势。播放节奏由战报驱动，停顿用延长帧时长处理。保留角色原画的轮廓、发丝、眼神、服装细节和配色。

篮球练习生的 [poses 与 clips](live/sprite-fighter.mjs) 分别登记原稿裁切坐标和播放顺序。待机六帧，普攻、绝招、救场与四组合拍各八帧，共 62 个帧位，首版高清动作库用 54 个独立姿势。普攻起收共用待机持球姿势，球飞行时用空手姿势。绝招与救场共用落地蹲姿，空接和接化发复用绝招举手姿势。

保持高清原稿。篮球练习生待机和普攻每格至少 768 × 1024，其他动作每格至少 512 × 768，按实际角色边界裁切。禁止拿低分辨率帧放大充当高清原稿。用 768 × 1152 或更高分辨率的动态画布，复用原立牌的 [printPaint](showcase3d/arena/pieces.mjs)，保留预乘透明度、漫画色码下的多级纹理过滤和四倍各向异性过滤。

在图鉴普通与全屏试招、实战中检查眼睛、发丝、鞋底、球衣扣和篮球纹路。逐招确认没有邻格残影、浅色底框、断脚或双球，缩小后黑色线稿仍清楚。换星、循环及重播都要核对。

大鹅中锋以[原画](art/u11.webp)为参考，用 ImageGen 绘制[二星黑绿球衣](art/goose-2.webp)和[三星紫金冠军装](art/goose-3.webp)。横肘、啄击、鹅来运转和鹅壶相争按大鹅自身星级显示箭纹或金翼。篮球按练习生自身星级显示。

蛋壳仔以[原画](showcase3d/arena/prints/u10.png)为参考，用 ImageGen 绘制[二星飞行员](art/shell-2.webp)和[三星机甲装](art/shell-3.webp)。头槌、炸弹和先有鸡按蛋壳仔自身星级显示橙色飞行装备或蓝色推进器。增援小鸡保持原画，合拍金印按黑哨鸡星级显示。

黑哨鸡以[原画](art/u9.webp)为参考，用 ImageGen 绘制[二星蓝衣主裁](art/referee-2.webp)和[三星金桂裁决官](art/referee-3.webp)。普攻、绝招、鸡场执法、哨声循环和先有鸡按自身星级显示蓝色双箭或金色桂冠。鸡皇和歌瓶的特效各自按实战星级显示。

橙龙以[原画](art/u8.webp)为参考，用 ImageGen 绘制[二星烈焰特技装](art/dragon-2.webp)和[三星翡翠龙鳞甲](art/dragon-3.webp)。特技拳、金龙、爆破、国宝特技队、乌黑浓密和再来一条按橙龙自身星级显示火焰或翡翠鳞片。

藤歌儿以[原画](art/u7.webp)为参考，用 ImageGen 绘制[二星红绸巡演装](art/ram-2.webp)和[三星白翼礼装](art/ram-3.webp)。怒音、草浪、返场、草原拳击赛和左右声道随自身星级显示红绸或白羽。歌瓶声纹独立按歌瓶星级显示。

瓜保熟以[原画](art/u6.webp)为参考，用 ImageGen 绘制[二星红巾瓜摊装](art/melon-2.webp)和[三星金叶瓜王装](art/melon-3.webp)。吐籽、砸瓜、救场和两组合拍按瓜保熟自身星级显示红巾瓜或金冠瓜。合拍搭档按各自星级显示。

歌瓶以[原画](art/u5.webp)为参考，用 ImageGen 绘制[二星录音夹克](art/bottle-2.webp)和[三星银紫燕尾服](art/bottle-3.webp)。跟我学一句、我来给你配音、再来一遍和四组合拍按歌瓶自身星级显示磁带卷盘和星形音叉，五连复读的电鞭仍跟随马抱锅。

雷菌以[原画](art/u4.webp)为参考，用 ImageGen 绘制[二星耳麦机能装](art/lei-2.webp)和[三星黑金发布会礼服](art/lei-3.webp)。手机单独渲染，飞来一机、ARE U OK、人人送手环、只要 1999 和这秤有问题分别使用蓝橙声纹与金色电路灯冠。

马抱锅以[原稿](showcase3d/arena/prints/u3.png)为参考，用 ImageGen 绘制[二星蓝银雷拳装](art/horse-2.webp)和[三星紫金太极甲](art/horse-3.webp)。高星原画直接保留空拳，独立裁出拳套和护腕。左右开弓、闪电五连鞭、接化发、五连复读、接化发球、闪电接化发分别随本人星级显示蓝白闪电和金色八卦。

赛博主唱的一星沿用[原稿](art/u2.webp)。以原稿为参考，用 ImageGen 制作[二星电音工装](art/voice-2.webp)和[三星琴键燕尾礼服](art/voice-3.webp)。高音破场、全麦开大、全麦返场、一键三连和唱跳篮球随主唱星级分别使用跳格电平和琴键双翼。

鸡皇的一星沿用[原始印刷稿](showcase3d/arena/prints/u1.png)。以原稿为参考，用 ImageGen 制作[二星蓝银仪仗装](art/emperor-2.webp)和[三星日冠凤羽甲](art/emperor-3.webp)，保留红鸡冠、白羽、手杖与站姿，给杖顶的动态宝珠留出空位。[鸡皇演出](royal.mjs)分别裁取两套服装的手臂与衣摆，普攻、御鸡出征、全鸡出动及鸡场执法、球里怎么有鸡、鸡不可失共用[银翼与日芒纹章](regalia.mjs)。

篮球练习生的一星沿用[原始印刷稿](showcase3d/player/standee-print.png)。以原稿为参考，用 ImageGen 保留银色中分、背带与运球姿势，制作[二星红色头带和闪电球](art/rookie-2.webp)与[三星金羽战袍和星纹球](art/rookie-3.webp)。[跳投](jump-shot.mjs)按各自的衣袖、裤腿、手套裁切。[特效](rookie.mjs)按球心和起跳位置绘制，四组合拍沿用各自的传球时间。

[独立版主菜单](art/home-qcd.webp)以[原菜单](art/home.png)为参考，保留持球的蛋形吉祥物、追光舞台、鸡群和三个原有按钮的位置，用 ImageGen 局部改成《球出道》。参考图与生成提示词见[主菜单改名](live/ART.md#主菜单改名)。[球场](art/court.png)与[江边外景](art/river.png)沿用已有画稿。

42 名队员与 13 位首领使用原创漫画造型。3D 球场按[立牌索引](live/prints.mjs)读取 55 张透明全身稿，其中 9 张沿用样板战原画，45 张源自漫画图集，另有一张[读谱人矢量稿](art/u54.svg)。Three.js 在场景里添加亚克力边缘、插脚和底座。详细来源、提示词和逐图核对见[正式棋盘印刷稿](live/ART.md)。

[58 件专属武器](weapons.mjs)包含 55 件角色武器和 3 件召唤物武器。图鉴和 2D 战斗共用 [Canvas 轮廓](flat.mjs)。3D 球场用 [基础模型](live/models.mjs)和[扩展模型](live/models-extra.mjs)组合出握柄、外壳和飞行物，再按[出手轨迹](live/motion.mjs)播放。

卡面按 [ui.mjs](ui.mjs) 使用下列图集。鸡皇、马抱锅、影流喵、电瓶侠、面筋鸽、退退壶、奥梨给这 7 张卡面直接截取对应立牌的上半身，配上网点放射背景，让选人和上场时的造型一致。以下保留原图集和外景的 ImageGen 制作记录。

## 星际联赛 · [平行宇宙异画](art/parallel.png)

ImageGen 原创漫画图集，1774 × 887 像素。按四列两行等分，从左至右读取。单格边长为图宽的四分之一，使用百分比定位以保留半像素分界。仅作收藏展示，不改变战斗或复盘数据。

| 行 | 第一列 | 第二列 | 第三列 | 第四列 |
|---|---|---|---|---|
| 上 | 0 篮球练习生 · 轨道投手 | 1 鸡皇 · 日冕王座 | 2 赛博主唱 · 星云主唱 | 3 马抱锅 · 雷霆锅侠 |
| 下 | 4 雷菌 · 磁暴菌 | 8 橙龙 · 彗星拳 | 37 影流喵 · 月影分身 | 41 奥梨给 · 超新星拳王 |

生成时参照[立牌索引](live/prints.mjs)中的八张原稿，其中 0、1、2、3、8 作为图像输入。提示词要点为正面半身、粗墨线与网点、星际赛场，分别突出星环篮球、日蚀皇冠、星云麦克风、青雷铁锅、磁场手机、流星火拳、月牙猫爪和喷射拳套。每格独立铺满，无文字和边框。

## 水墨江湖 · [平行宇宙异画](art/jianghu.png)

ImageGen 原创图集，1774 × 887 像素。与「星际联赛」共用四列两行的百分比定位。[卡册](collection.mjs)的异画编号从第九项开始对应下表，[图鉴](gallery.mjs)按同一顺序显示称号。仅供收藏展示。

| 行 | 第一列 | 第二列 | 第三列 | 第四列 |
|---|---|---|---|---|
| 上 | 5 歌瓶 · 听泉客 | 6 瓜保熟 · 一刀青 | 7 藤歌儿 · 长啸山君 | 36 金颗粒 · 金穗庄主 |
| 下 | 38 电瓶侠 · 奔雷镖师 | 39 面筋鸽 · 炭火剑客 | 40 退退壶 · 云蒸掌门 | 9 黑哨鸡 · 铁哨判官 |

参照[立牌索引](live/prints.mjs)中的八张原稿，前五张作为图像输入。提示词要点为宣纸水墨、矿物设色、金线绣袍、远山与彩日，正面半身，每格独立铺满，不加文字和边框。依次画出瀑布旁吹笛的蓝玻璃瓶、手持瓜刃的西瓜、金色卷角的长啸公羊、持穗纹折扇的玉米、戴护目镜与雷电拳套的仓鼠、持烤面筋剑的灰鸽、壶嘴冒汽的青瓷茶壶和举银哨的白公鸡。

## [cast.webp](art/cast.webp)

前九位队长以篮球、鸡群、菌菇、歌瓶和西瓜等元素区分，图格从左到右、从上到下排列。

| 左 | 中 | 右 |
| --- | --- | --- |
| 篮球练习生 | 鸡皇 | 赛博主唱 |
| 马抱锅 | 雷菌 | 歌瓶 |
| 瓜保熟 | 藤歌儿 | 橙龙 |

## [guests.webp](art/guests.webp)

前两行是另外六位队长。末行对应三名陪练首领，角色及技能按[首领表](rivals.mjs)的头像编号匹配。

| 左 | 中 | 右 |
| --- | --- | --- |
| 金颗粒 | 影流喵 | 电瓶侠 |
| 面筋鸽 | 退退壶 | 奥梨给 |
| 鸡场拆迁队 | 健身房教头 | 无限返工制片人 |

## [animals.webp](art/animals.webp)

```text
A single SQUARE 1:1 video game sprite atlas. Exactly 3 by 3 separate square illustrated static portrait icons, 9 different characters. Precisely regular grid boundaries at thirds, no gutters and no borders. The nine cells touch edge to edge. Fill the entire image with them. Every cell has a single extremely legible, memorable, front-facing centered face close up, head and shoulders, symmetrical cheeks, face directly to camera, straight heads, 9 percent margin on top of head and sides. Visual direction: collectible sticker album for a comedy Chinese talent competition. Beautiful, distinctive, irreverent 1990s Japanese graphic manga, professional hand-inked hatch details, deep aubergine inky outlines, colorful vivid cel shading, cream highlights and halftone radial burst patterns, differently colored flat pop art background in each cell. Over-the-top, iconic, expressive, amusing; each silhouette reads at 56 pixels. Absolutely NO text, numerals, borders, logos, watermarks, sweat or droplets, no tongues, no duplicate characters. Nine original eccentric animal & mascot contestants. Top row: 1. red comb white rooster basketball referee with black striped white shirt whistle around neck, angry determined, fiery orange red backdrop. 2. tiny yellow fluffy chick wearing an eggshell helmet like a crown with very serious frown on violet. 3. white goose with an athletic sweatband and red basketball jersey, grumpy, teal background. Middle row: 4. martial arts panda in black and white wing chun suit with white suspenders, gold backdrop. 5. gray pigeon mail carrier official peaked hat with a small clock badge, purple background. 6. a capybara with a tangerine on his head meditating, mint green backdrop. Bottom row: 7. intense grinning red crayfish wearing disco headphones, magenta background. 8. cool muscular Shiba Inu in sports jacket with silver middle parted swept hair and dark sunglasses, blue backdrop. 9. a regal fierce mechanical rooster mech head, gold armor plates, glowing eyes, red metal crest, vivid dark red background.
```

## [legends.webp](art/legends.webp)

```text
A single SQUARE 1:1 video game sprite atlas. Exactly 3 by 3 separate square illustrated static portrait icons, 9 different characters. Precisely regular grid boundaries at thirds, no gutters and no borders. The nine cells touch edge to edge. Fill the entire image with them. Every cell has a single extremely legible, memorable, front-facing centered face close up, head and shoulders, symmetrical cheeks, face directly to camera, straight heads, 9 percent margin on top of head and sides. Visual direction: collectible sticker album for a comedy Chinese talent competition. Beautiful, distinctive, irreverent 1990s Japanese graphic manga, professional hand-inked hatch details, deep aubergine inky outlines, colorful vivid cel shading, cream highlights and halftone radial burst patterns, differently colored flat pop art background in each cell. Over-the-top, iconic, expressive, amusing; each silhouette reads at 56 pixels. Absolutely NO text, numerals, borders, logos, watermarks, sweat or droplets, no tongues, no duplicate characters. Nine very distinct original Chinese parallel universe stage performers in costume who are NOT internet celebrities. Upper row: 1. white haired ancient swordsman, long center-parted silver hair, silvery eyebrows, lush cyan robes, cyan backdrop. 2. haughty rich young woman in traditional Tang phoenix opera crown and red silk, sharp bold eyes, crimson backdrop. 3. huge square jawed roaring heavily mustached dark bearded ancient Chinese red and gold armored general with pheasant feathers, orange backdrop. Middle row: 4. pink haired twin buns joyful young adult female rapper wearing neon headphones, magenta. 5. lanky mournful bald old taoist sage with a small long white beard, purple robe, holding a green jade hourglass, dark green. 6. cool black haired young woman with green bangs covering one eye, a silver mask over her mouth and a small ninja throwing star, plum backdrop. Last row: 7. wide-eyed goofy curly-haired orange street basketball boy with white headband, blue background. 8. powerful big red haired martial artist woman with boxing gloves, yellow backdrop. 9. mysterious elegant young male prince with middle parted platinum hair wearing celestial golden spiked halo and a black coat with two white straps and cosmic jewelry, midnight purple, starry backdrop.
```

## [props.webp](art/props.webp)

```text
A single SQUARE 1:1 video game sprite atlas. Exactly 3 by 3 separate square illustrated static portrait icons, 9 different characters. Precisely regular grid boundaries at thirds, no gutters and no borders. The nine cells touch edge to edge. Fill the entire image with them. Every cell has a single extremely legible, memorable, front-facing centered face close up, head and shoulders, symmetrical cheeks, face directly to camera, straight heads, 9 percent margin on top of head and sides. Visual direction: collectible sticker album for a comedy Chinese talent competition. Beautiful, distinctive, irreverent 1990s Japanese graphic manga, professional hand-inked hatch details, deep aubergine inky outlines, colorful vivid cel shading, cream highlights and halftone radial burst patterns, differently colored flat pop art background in each cell. Over-the-top, iconic, expressive, amusing; each silhouette reads at 56 pixels. Absolutely NO text, numerals, borders, logos, watermarks, sweat or droplets, no tongues, no duplicate characters. Nine highly distinctive absurd fantasy living inanimate objects as funny performers with a face, not human, with clear big readable expressions. Top row: 1. a grumpy anthropomorphic orange basketball with a hoop like a crown, fire brows, blue background. 2. frowning black retro CRT television with a dancing green zigzag on screen below two grumpy square eyes, rabbit ears antenna, pink. 3. an astonished retro golden recording microphone on a tuxedo collar with eyes and a red bowtie, purple. Middle row: 4. chunky futuristic purple and blue cyber mecha pilot robot armored face with two white vertical stripes down its black chest, lightning backdrop. 5. a grumpy rectangular takeout bento box with rice and a fried egg on its head, wooden chopsticks, green. 6. expressive black film director's clapperboard with angry eyes, megaphone, yellow background, NO lettering. Bottom row: 7. a squeaky metallic chrome alarm clock with two bells like ears, a furious expression and clock hands instead of moustache, no numbers, teal. 8. threatening dark purple cloud spirit made of angry red comic speech bubbles with white jagged teeth, glowing red eyes, black backdrop. 9. a handsome smug silver alien in a transparent fishbowl space helmet with Saturn ring and little orange spheres orbiting him, navy stars background.
```

## [rivals.webp](art/rivals.webp)

```text
A single SQUARE 1:1 video game sprite atlas. Exactly 3 by 3 separate square illustrated static portrait icons, 9 different characters. Precisely regular grid boundaries at thirds, no gutters and no borders. The nine cells touch edge to edge. Fill the entire image with them. Every cell has a single extremely legible, memorable, front-facing centered face close up, head and shoulders, symmetrical cheeks, face directly to camera, straight heads, 9 percent margin on top of head and sides. Visual direction: collectible sticker album for a comedy Chinese talent competition. Beautiful, distinctive, irreverent 1990s Japanese graphic manga, professional hand-inked hatch details, deep aubergine inky outlines, colorful vivid cel shading, cream highlights and halftone radial burst patterns, differently colored flat pop art background in each cell. Over-the-top, iconic, expressive, amusing; each silhouette reads at 56 pixels. Absolutely NO text, numerals, borders, logos, watermarks, sweat or droplets, no tongues, no duplicate characters. Nine original surreal ultimate antagonists of an intergalactic basketball show. Top row: 1. an enormous barking white rooster referee in vertical black and white stripes and a golden referee whistle, angry, vibrant orange. 2. a ball-shaped red and black basketball hoop monster with bared fanged teeth wearing a bent orange hoop like a hat, teal background. 3. angry giant yellow chick hatching out of a shiny cracked white eggshell with a steel visor, purple. Middle row: 4. wild haired grinning evil sound engineer with red rectangular glasses and huge headphones with a purple mohawk, electric yellow. 5. an angry evil movie director in black cap with huge black sunglasses and a megaphone, pink. 6. huge blue glowering bronze flying grandfather clock monster with gears, gold. Bottom row: 7. huge green spectral angry troll with enormous keyboard keys for teeth, no text, green. 8. an oversized divine basketball player robot with gold and white samurai helmet, glowing cyan eyes, stadium lights backdrop. 9. an intimidating dark cosmic talent judge, pitch black face under purple cowl, golden fiery eyes, surrounded by a bright golden ring of planets amidst bright purple stars and lightning.
```

## [market.webp](art/market.webp)

```text
Ordinary casual Android photo, horizontal 16:9, taken slightly from above of a cluttered lived-in Chinese neighborhood open air produce market in the morning. Scratched table, green crates of bok choy and tomatoes, garlic, a balance, electrical cables, counter, industrial lighting, some grayscale details. On the lower right side of the frame about two thirds across, in the middle of other produce lies a single round natural dark burnt-orange kabocha pumpkin whose thin deep curving grooves happen to resemble a basketball seam pattern a little. The orange pumpkin is a small but legible detail, at most 15 percent of the width. Entirely authentic produce market photographed in China. Ordinary daylight, natural colors, not polished staged studio shot. All in focus. No actual basketball, no sport props, no humans, no writing or labels, no watermark.
```

## [lane.webp](art/lane.webp)

```text
Realistic unedited travel photo horizontal 16:9, slightly hazy late afternoon, a quiet small-town Chinese neighborhood apartment courtyard after the rain full of small details. A bicycle, a wet lane, white stucco, a few faded signs too small to read, factory windows, scooters, many flowerpots and AC units. A clothesline on the left side of the frame amongst different pieces of drying laundry has a large plain black bath towel draped over the line, and on the front of this black towel two narrow off-white cloths hang over it, vertically a short distance apart at slightly uneven angles, as if they were a pair of suspenders BY CHANCE. The towel is a smaller detail taking up at most one fifth of image width. All is very ordinary, not symmetrical, casual composition, no actual garments with straps, no illustrations or person, no sports or logos.
```

## [locations.webp](art/locations.webp)

```text
A finished, precisely aligned 4-column by 3-row sprite atlas of 12 independent colorful location illustrations for an absurdist comic-book basketball and variety show game set in China. ONE widescreen LANDSCAPE 16:9 canvas, four columns and three rows, no gaps whatsoever, images join directly with clean straight transitions at x=25%,50%,75% and y=1/3 and 2/3. Each picture fills its entire landscape rectangular cell with no text or numbers or letters anywhere. Each tile is an attractive professionally crafted game background with one big readable central object and lots of funny peripheral details, full color, fantastically tactile hand inked manga hatch details, deep plum colored chunky outlines with small flecks, strong comic cell shading with cream highlights, halftone Ben Day dots, bright graphic color design, rich warm lighting and very legible at a small size. Same visual language across the sheet but unique easy-to-distinguish dominant colors in each cell. No faces, no humans, no text, no UI, no captions, no frames or borders. No palette squares.
Strictly from LEFT to RIGHT:
TOP ROW: 1. Colorful orange and green corner convenience store at dusk with an enormous advertising inflatable basketball on the roof and rows of drinks. 2. Gleaming cyan dance rehearsal room with a shiny wooden floor, an old pink portable boombox around center, mirrors and ballet barre. 3. Film editing room at midnight, violet, huge CRT monitor with a multicolored editing timeline made of only blocks, two big movie reels, a clapperboard. 4. Warm yellow homestyle little Chinese canteen with a heaping serving of rice in a metal lunch tray on the counter topped with a hilarious enormous roasted chicken drumstick and a sunny-side-up egg.
MIDDLE ROW: 5. A bright hot-pink tailor's clothing shop. Black suspenders attached to gray dungarees hanging from an ornate hanger prominently in the foreground, colorful sports clothes in racks behind. 6. Orange and brown backstage props warehouse, a wooden crate bursting with basketballs, a chrome microphone, bright metallic sneakers and a golden egg. 7. Gold and dark red grand talent audition stage, warm red velvet curtains, a huge glowing gold star and a single chrome mic in the center spotlight. 8. Red boxing gym with giant red boxing gloves hung over the ropes of a boxing ring, punching bag.
BOTTOM ROW: 9. Neon blue streamer studio seen from the side with ring light, mobile phone on tripod, live chat represented only by floating tiny pink hearts, dazzling LED strips. 10. Acid green and gold mechanical repair garage, yellow robot work arms reassembling a giant cracked metallic silver egg over a work table, electric sparks. 11. Aquamarine television shooting studio with one oversized matte black film camera on tripod, two studio floodlights, black and white clapper board and turquoise cyclorama backdrop. 12. Pastoral wide green forest photograph spot in subtropical South China, sunlit river island with two clumps of green bamboo and distant blue mountains, old tourist camera with red strap in bottom left foreground.
```

## 比赛音效

大鹅、鸡群和两次篮球落地为 Sound 生成的独立音效。游戏版用单声道 24 kHz PCM，剪掉前后空白，缩短两次鹅叫和落球之间的间隔，做了短淡入淡出和音量调整。普通攻击与界面反馈仍用 Web Audio 合成。四倍速略过较长的音效，静音关闭全部音效。

- [这条保了](sfx/keep-take.wav) 为金牌场记的中文喊话，使用本机 Microsoft Kangkang 合成并做扩音器滤波。
- [大鹅](sfx/goose.wav) 用于「鹅来运转」。
- [鸡群](sfx/chickens.wav) 用于「球里怎么有鸡」「全鸡出动」和孵鸡相关合拍、赛制。
- [篮球](sfx/basket.wav) 用于「只因铁山靠」和传球相关合拍。

## 梗大乱斗首页与三级图鉴

独立服务图鉴的「查看大图」按需读取 1254 × 1254 PNG 原稿。前 24 枚强化对应 `art/full-perk-0.png` 至 `art/full-perk-23.png`，65 件装备对应 `art/full-gear-0.png` 至 `art/full-gear-64.png`。编号与图集一致。列表、详情和战斗仍使用图集，首页不内嵌这些原稿。离线单文件仍使用图集。后续确认新图时同步登记 [独立服务资源](assets.cjs)，点开弹窗检查原稿分辨率、编号和实际显示尺寸。

独立入口使用 art/home-qcd.webp（1672×941），标题 art/title.webp 与按钮独立叠加。art/home-thumb.webp（640×360，61,554 字节）由同一原画导出，仅供预览，未加入大厅。图鉴三枚图标来自 art/album-nav.webp。

原画提示要点为横版 16∶9，深紫墨线与复古印刷网点，左侧橙红速度线留白，右侧银灰中分头、黑衬衫白背带的篮球鸡双手抱球冲向镜头。黑哨鸡、熊猫教头、大鹅中锋、电音龙虾与机甲战鸡在聚光灯下抢球。无文字、界面或汗珠。

资源版本 3886dd996d92。电脑端 1920×1080 与 2560×1440 检查主画、标题、入口及图鉴，另以 1998×1261 复核图鉴。12 页切换选卡均未出现横向溢出。队员、武器与双人合拍可打开试招。

## 音乐盒经典选段

从 Wikimedia Commons 下载以下录音，截取选段，统一为单声道 24 kHz PCM，调整音量并淡入淡出。时间以来源文件起点为准，单位为秒。

| 游戏曲目 | 作曲者与来源录音 | 选段 | 来源页的公版说明 |
| --- | --- | --- | --- |
| 角斗士入场曲 | 尤利乌斯·伏契克 · [美国海军陆战队乐团](https://commons.wikimedia.org/wiki/File%3AJulius_Fu%C4%8D%C3%ADk%27s_%22Entrance_of_the_Gladiators%22%2C_performed_by_the_U.S._Marine_Band.oga) | 9.90–47.15 | 原作已进入公有领域，录音标注为美国联邦政府职务作品 |
| 康康舞曲 | 奥芬巴赫 · [Musopen](https://commons.wikimedia.org/wiki/File%3AOffenbach_-_Orpheus_in_the_Underworld_-_Overture%2C_Can_Can_section.ogg) | 30.35–60.85 | 作者使用 Creative Commons Public Domain Dedication 声明录音进入公有领域 |
| 野蜂飞舞 | 里姆斯基-科萨科夫 · [美国陆军乐团](https://commons.wikimedia.org/wiki/File%3ARimsky-Korsakov_-_flight_of_the_bumblebee.oga) | 0.15–78.90 | 原作已进入公有领域，录音标注为美国联邦政府职务作品 |
| 山魔王的宫殿 | 格里格 · [Musopen 交响乐团](https://commons.wikimedia.org/wiki/File%3AMusopen_-_In_the_Hall_Of_The_Mountain_King.ogg) | 88.00–153.70 | Musopen 声明录音进入公有领域并允许任何用途 |

上述标注仅对应链接中的录音。美国联邦政府作品在美国的公版地位及公有领域声明在其他地区的效力可能因地区而异。

## 图鉴独立图标

42 位队员的档案头像使用 `art/profile-0.webp` 至 `art/profile-6.webp`，每张 3 列 2 行，按队员编号从左到右、从上到下排列。档案和队员信息卡共用头像，战斗动画继续使用原有立绘和分层素材。

队员头像、38 枚双人合拍和 12 枚阵容羁绊每格均为 512 × 512 像素。缩略图和详情使用同一格，独立服务的大图按下方编号加载。图鉴所有分类的「查看大图」统一按强化效果的尺寸显示，正方形边长取视口高度的 78%、宽度的 82% 和 960 CSS 像素中的最小值。图片等比显示，切换原稿时保持画框尺寸。前三枚羁绊使用独立 WebP，其余九枚从羁绊图集的第一格开始排列。

`art/book-*.webp` 按分类每张 4 列 4 行。合拍、羁绊及前 42 位队员的技能和武器单格为 512 像素。专属武器共 58 件，末张武器图集单格 312 像素。强化效果 106 枚，单格 320 像素。装备合成 65 枚，单格 416 像素。替换时保持格位，新增条目需同步核对顺序、资源清单和图鉴测试。图鉴、道具箱、2D 棋子和 3D 血条共用装备图集。战斗演出仍使用原有武器模型。

### 图鉴大图资源

独立服务在打开弹窗后按编号加载 1254 × 1254 的单图。原有 65 件装备和前 24 枚强化继续使用已确认的 PNG。其余位图单独打包为 `art/full-类别-编号.webp`，不嵌入首页。按原始分格取材，低于目标分辨率的图使用同系列高清图训练的方向滤波器增强。原始细节受素材分辨率限制。

| 类别 | 编号 | 用途 |
| --- | --- | --- |
| profile | 0–53 | 队员档案、持有者、奖章、卡册、开局配置与已揭晓结局等共用。54 号保留矢量原图 |
| trait | 0–11 | 前三枚独立羁绊，图集格位加 3 对应后九枚 |
| duet | 0–37 | 双人合拍 |
| weapon | 0–57 | 专属武器，叠放在持有者右下角 |
| parallel | 0–15 | 两套已解锁异画，按 altIds 排列 |
| perk | 24–105 | 其余强化的现有画面，后续逐枚确认新稿后改用 PNG |

锁、奖杯等图形使用 SVG。保留条目的解锁条件。验收时在 1920×1080 和 2560×1440 打开各类弹窗，核对图片的实际像素、武器叠层和图号。图集不能代替单图做清晰度验收。
