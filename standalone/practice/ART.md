# 球出道 · 美术与音效

[独立版主菜单](art/home-qcd.webp)以[原菜单](art/home.png)为参考，保留持球的蛋形吉祥物、追光舞台、鸡群和三个原有按钮的位置，用 ImageGen 局部改成《球出道》。参考图与生成提示词见[主菜单改名](live/ART.md#主菜单改名)。[球场](art/court.png)与[江边外景](art/river.png)沿用已有画稿。

42 名队员与 13 位首领使用原创漫画造型。3D 球场按[立牌索引](live/prints.mjs)读取 55 张透明全身稿，其中 9 张沿用样板战原画，45 张源自漫画图集，另有一张[读谱人矢量稿](art/u54.svg)。Three.js 在场景里添加亚克力边缘、插脚和底座。详细来源、提示词和逐图核对见[正式棋盘印刷稿](live/ART.md)。

[58 件专属武器](weapons.mjs)包含 55 件角色武器和 3 件召唤物武器。图鉴和 2D 战斗共用 [Canvas 轮廓](flat.mjs)。3D 球场用 [基础模型](live/models.mjs)和[扩展模型](live/models-extra.mjs)组合出握柄、外壳和飞行物，再按[出手轨迹](live/motion.mjs)播放。

卡面按 [ui.mjs](ui.mjs) 使用下列图集。鸡皇、马抱锅、影流喵、电瓶侠、面筋鸽、退退壶、奥梨给这 7 张卡面直接截取对应立牌的上半身，配上网点放射背景，让选人和上场时的造型一致。以下保留原图集和外景的 ImageGen 制作记录。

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

- [大鹅](sfx/goose.wav) 用于「鹅来运转」。
- [鸡群](sfx/chickens.wav) 用于「球里怎么有鸡」「全鸡出动」和孵鸡相关合拍、赛制。
- [篮球](sfx/basket.wav) 用于「全场起立」和传球相关合拍。
