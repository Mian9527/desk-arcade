# 《球出道》正式棋盘印刷稿

[立牌索引](prints.mjs)按图鉴编号取图。0 号沿用[中分篮球手](../showcase3d/player/standee-print.png)，1、3、10、37–41 号沿用[八人战的八幅原画](../showcase3d/arena/prints/art.md)。下面 45 幅全身印刷面共 3,687,772 字节。54 号[读谱人](../art/u54.svg)单独使用 SVG。队员名称见[选手表](../roster.mjs)，首领使用[首领表](../rivals.mjs)中的 `face` 编号。

## 参考图与导出

五张 1254 × 1254 透明图集均使用内置 `image_gen.imagegen`，设置 `transparent_background=true`。第一张参考图都是[鸡皇](../showcase3d/arena/prints/u1.png)，用于统一漫画线条、配色和站姿。其余参考图见下表。每张图集按从左到右、从上到下编号 1–9。印刷面不带亚克力边、插脚和底座，场景加载时再添加。

| 图集 | 第二张参考图 | 第三张参考图 | 角色来源 |
| --- | --- | --- | --- |
| A | [队员](../art/cast.webp) | — | 2、4–8 按原头像，9、11、36 结合[动物](../art/animals.webp)和[特邀](../art/guests.webp)的造型写入提示词 |
| B | [动物](../art/animals.webp) | [特邀](../art/guests.webp) | 动物图的中、下两排和特邀图的最后一排 |
| C | [传奇](../art/legends.webp) | — | 头像原顺序 |
| D | [道具](../art/props.webp) | — | 头像原顺序 |
| E | [首领](../art/rivals.webp) | — | 头像原顺序 |

使用 Node.js 和 sharp 0.34.5 读取各图集中透明度不低于 45 的八邻域连通区域。按每个角色的独立外接框截取，保留不影响相邻角色的 1–5 像素边距，四周再加 8 像素全透明留白。按原始尺寸编码 WebP，参数为 `quality=94`、`alphaQuality=100`、`effort=6`、`smartSubsample=true`。颜色使用有损压缩，解码后的透明度与原稿截取区域逐像素一致。

A6 橙龙单独用 image_gen 重绘为黑金龙纹圆领短袖、白手套双拳姿态。透明原图 1086 × 1448，经 sharp 0.35.6 缩至 306 × 408，四周各加 12 像素透明边，导出 330 × 432 WebP。

B6 机甲战鸡另用 image_gen 重绘，透明底 384 × 426 像素，四周留白至少 12 像素。双拳连同腕甲沿原画轮廓拆分，伸缩臂连接指节与肘部。两侧红羽在破壳时展开，收拳时轻震。C1 御球剑仙同样单独重绘，透明底 424 × 424 像素，脚下剑鞘右端留出鞘口。

## 逐图核对

45 张 WebP 宽 279–424 像素，高 408–443 像素。解码后逐张检查，在透明度 45、128 两个阈值下均只有一个连通区域，四边至少 8 像素全透明。按 [索引](prints.mjs) 检查了 54 个编号均能定位到文件。另在原图及深色底的缩略排图上，逐格对照脸部、标志道具、手部、鞋面和外轮廓，未见邻格残留、缺脚或裁边。

下表沿用[八人战的测量方法](../showcase3d/arena/prints/art.md)。以透明度 45 的墨迹外接框中心为横坐标零点，将墨迹高度归一到 2.88。在离底边 3.5% 高处取最长的两段连续墨迹，分别记录两只鞋的中心，供校对插脚。42 号的短线段来自鞋旁的破拆工具。

| 图格 | 印刷面 | 名称 | 墨迹宽 × 高（像素） | 左右鞋中心横坐标 |
| --- | --- | --- | --- | --- |
| A1 | [u2.webp](../art/u2.webp) | 赛博主唱 | 287 × 394 | -0.672，0.621 |
| A2 | [u4.webp](../art/u4.webp) | 雷菌 | 291 × 399 | -0.660，0.639 |
| A3 | [u5.webp](../art/u5.webp) | 歌瓶 | 281 × 397 | -0.628，0.617 |
| A4 | [u6.webp](../art/u6.webp) | 瓜保熟 | 294 × 402 | -0.663，0.627 |
| A5 | [u7.webp](../art/u7.webp) | 藤歌儿 | 341 × 400 | -0.835，0.533 |
| A6 | [u8.webp](../art/u8.webp) | 橙龙 | 280 × 406 | -0.681，0.653 |
| A7 | [u9.webp](../art/u9.webp) | 黑哨鸡 | 295 × 415 | -0.645，0.642 |
| A8 | [u11.webp](../art/u11.webp) | 大鹅中锋 | 329 × 410 | -0.783，0.783 |
| A9 | [u36.webp](../art/u36.webp) | 金颗粒 | 295 × 411 | -0.652，0.645 |
| B1 | [u12.webp](../art/u12.webp) | 熊猫教头 | 300 × 393 | -0.696，0.718 |
| B2 | [u13.webp](../art/u13.webp) | 鸽子导演 | 308 × 399 | -0.740，0.585 |
| B3 | [u14.webp](../art/u14.webp) | 卡皮巴拉 | 291 × 404 | -0.610，0.624 |
| B4 | [u15.webp](../art/u15.webp) | 电音龙虾 | 299 × 394 | -0.705，0.636 |
| B5 | [u16.webp](../art/u16.webp) | 中分柴 | 288 × 394 | -0.654，0.665 |
| B6 | [u17.webp](../art/u17.webp) | 机甲战鸡 | 356 × 400 | -0.580，0.583 |
| B7 | [u42.webp](../art/u42.webp) | 鸡场拆迁队 | 306 × 401 | -0.496，0.675 |
| B8 | [u43.webp](../art/u43.webp) | 健身房教头 | 344 × 409 | -0.613，0.595 |
| B9 | [u44.webp](../art/u44.webp) | 无限返工制片人 | 278 × 401 | -0.639，0.618 |
| C1 | [u18.webp](../art/u18.webp) | 御球剑仙 | 371 × 397 | 脚下为整条剑鞘 |
| C2 | [u19.webp](../art/u19.webp) | 宫廷主舞 | 253 × 408 | -0.554，0.544 |
| C3 | [u20.webp](../art/u20.webp) | 虎牢门神 | 384 × 405 | -0.551，0.736 |
| C4 | [u21.webp](../art/u21.webp) | 双马尾 | 314 × 403 | -0.672，0.554 |
| C5 | [u22.webp](../art/u22.webp) | 时光道长 | 290 × 400 | -0.594，0.673 |
| C6 | [u23.webp](../art/u23.webp) | 夜行剪辑师 | 280 × 407 | -0.591，0.647 |
| C7 | [u24.webp](../art/u24.webp) | 街球少年 | 290 × 415 | -0.638，0.635 |
| C8 | [u25.webp](../art/u25.webp) | 红拳领舞 | 305 × 417 | -0.604，0.649 |
| C9 | [u26.webp](../art/u26.webp) | 两年半完全体 | 280 × 416 | -0.592，0.606 |
| D1 | [u27.webp](../art/u27.webp) | 漏气篮球 | 347 × 401 | -0.481，0.600 |
| D2 | [u28.webp](../art/u28.webp) | 雪花电视 | 264 × 397 | -0.569，0.588 |
| D3 | [u29.webp](../art/u29.webp) | 金话筒 | 276 × 399 | -0.628，0.444 |
| D4 | [u30.webp](../art/u30.webp) | 背带机甲 | 347 × 392 | -0.647，0.716 |
| D5 | [u31.webp](../art/u31.webp) | 鸡腿盒饭 | 298 × 392 | -0.588，0.687 |
| D6 | [u32.webp](../art/u32.webp) | 金牌场记 | 295 × 393 | -0.583，0.689 |
| D7 | [u33.webp](../art/u33.webp) | 迟到闹钟 | 274 × 405 | -0.590，0.590 |
| D8 | [u34.webp](../art/u34.webp) | 弹幕大王 | 293 × 400 | -0.648，0.619 |
| D9 | [u35.webp](../art/u35.webp) | 宇宙练习生 | 297 × 402 | -0.523，0.566 |
| E1 | [u45.webp](../art/u45.webp) | 黑哨裁判 | 335 × 406 | -0.674，0.649 |
| E2 | [u46.webp](../art/u46.webp) | 篮筐吞噬者 | 345 × 399 | -0.697，0.686 |
| E3 | [u47.webp](../art/u47.webp) | 蛋壳保卫科 | 343 × 382 | -0.709，0.705 |
| E4 | [u48.webp](../art/u48.webp) | 失控调音师 | 334 × 410 | -0.745，0.734 |
| E5 | [u49.webp](../art/u49.webp) | 恶剪总导演 | 341 × 405 | -0.754，0.729 |
| E6 | [u50.webp](../art/u50.webp) | 拖延症闹钟 | 382 × 411 | -0.680，0.687 |
| E7 | [u51.webp](../art/u51.webp) | 键盘大魔王 | 357 × 411 | -0.701，0.701 |
| E8 | [u52.webp](../art/u52.webp) | 禁区百吨王 | 386 × 413 | -0.722，0.732 |
| E9 | [u53.webp](../art/u53.webp) | 平行宇宙的你 | 364 × 412 | -0.689，0.710 |

## 立牌提示词

每次按顺序拼接通用开头、对应图集的内容和通用结尾，段间留一空行。

### 通用开头

```text
Use case: style-transfer, illustration-story. Transform the studio's own original fantasy roster into a single SQUARE TRANSPARENT 3 BY 3 SPRITE ATLAS. Image 1 is a FINISH AND PROPORTIONS reference only. Match its masterful high-contrast hand-inked sports manga linework, chunky confident 2.3-head-tall figures, warm key and cool lavender bounce, saturated colors, halftone and engraved details, luminous highlights and rich cel shadows. Do not copy Image 1's particular character or costume.
FORMAT IS CRITICAL: NINE DIFFERENT ENTIRE FULL BODY ATHLETES. Three columns and three rows exactly. Equal square invisible cells, one centered cutout per cell. Center at x 16.7%, 50%, 83.3% and y 16.7%, 50%, 83.3%. Empty uninterrupted transparent margins, vertical and horizontal gutters 5% of whole image at every third boundary. All figures the same visual size, each fits in 25% of image height and 24% of width. Leave clear empty space above each head and below every pair of shoes, including outside edges. Different poses but always directly front-facing face, nose or beak centered, eyes looking at camera. Bent-knee sports stance, chunky mitten hands or paws, clear gestures, two legs, TWO distinct large detailed basketball sneakers with ivory soles planted on the same baseline, feet slightly apart. Every mascot including their prop is a SINGLE CONNECTED SILHOUETTE, taller than wide, readable at icon size. No floating items, extra fingers, ground, shadow, bases, white outlines, sparkles, logos, UI, borders, text, sweat drops or protruding tongues. Transparent alpha cutouts only. No overlap or cropping.
```

### A 队员

```text
Portrait reference: Image 2. Make new full-body illustrations following the list here, using only those face details specified. Six characters from Image 2, plus three additional sports mascots.
Top left: Cyber lead singer, egg-chick with silver center parted wavy hair, glossy obsidian face, cyan-pink equalizer eyes and a tiny centered orange beak, vivid purple hi-tech jacket and silver microphone, purple sneakers.
Top center: Lightning mushroom, giant yellow mushroom cap marked with one bold black lightning zigzag, cream stem with mischievous face, navy business jacket, blue tie, black remote raised, cobalt sneakers.
Top right: Talking bottle, cyan glass round potion flask head with cork and blue water, round spectacles and large black headphones, purple waistcoat and bow tie, chrome microphone near chest, white sneakers.
Middle left: Watermelon tester, green striped watermelon head with curling sprout, angry dark brows, confident closed smirk, dark shirt, green apron with ivory suspenders, one gloved hand displays bright red melon wedge, red sneakers.
Middle center: Singing ram, woolly white ram with magnificent spiraled amber horns, thick curled black mustache and pointy goatee, turquoise blue and gold Mongolian sports coat, one hoof across chest, mouth singing, turquoise sneakers.
Middle right: Citrus dragon, orange peel texture, antlers, cream mustache and small green leaf, toothy grin, black silk kung fu jacket with yellow fasteners, holding a gold pump bottle, amber sneakers.
Bottom left: Stern white rooster with large scarlet comb and wattle, golden closed beak, black-and-white vertically striped referee shirt with silver whistle at neck, one wing indicating a foul, black sneakers. NO crown.
Bottom center: Angry white goose, red-white tennis headband, long narrow neck, large flattened closed orange bill, red sleeveless basketball uniform, red sneakers, clenched wing fists in a defensive crouch.
Bottom right: Yellow corn cob with distinct plump kernels, tiny green round sunglasses and sly smile, bright green husks clasping the sides of a tuxedo jacket with ivory bow tie, white gloved thumbs-up, bright green sneakers.
```

### B 动物与特邀首领

```text
Image 2 supplies the portraits for the first 6 figures from its middle and lower rows, and Image 3 supplies the final 3 from its bottom row. Translate the faces faithfully into full-body court athletes.
Top left: Martial arts giant panda, stern determined eyes under angled black brows, cream-white face and round black ears, black traditional Chinese kung fu jacket with white clasps and white suspenders, black jogging pants and ivory sneakers, one black paw fist forward, other to one side.
Top center: Purple grey courier pigeon, iridescent teal and lavender neck feathers, short centered ivory beak, navy officer cap adorned with a gold-rimmed clock dial, red necktie and navy jacket with brown leather mailbag. The wing displays a sealed envelope, indigo sneakers.
Top right: Serene orange-brown capybara monk, massive snout, closed calm eyes, a single small mandarin orange with leaf resting on top of his head, amber athletic robe, wooden prayer beads, two paws folded together, saffron sneakers.
Middle left: An eager bright red anthropomorphic crayfish, two curled RED antennae touching black silver DJ headphones, giant toothy grin, two large lobster claw boxing mitts pointed forward, small charcoal shorts, scarlet sneakers.
Middle center: Cheeky honey colored Shiba Inu with triangular ears, silver middle parted wavy hair, dark sunglasses, regal navy sports jacket with white stripes, blue track pants, flexing arms, blue court sneakers.
Middle right: A powerful gold robotic rooster with a dramatic angular scarlet metal comb, glowing eyes, golden eagle beak, bold crimson and gold mechanical wing armor, legs in vermilion high-tech sneakers, talon fists.
Bottom left: Chick demolition worker with fluffy sunny yellow feathers, furious expression, orange construction helmet with big clear safety goggles, orange reflective work vest with black stripes, grey work gloves, holding chunky yellow power hammer, orange safety sneakers.
Bottom center: A bright red rooster weightlifting coach, dramatic curly white moustache, cobalt sports headband, navy singlet, a silver dumbbell in each wing, blue-white court sneakers.
Bottom right: Anthropomorphic silver movie film reel head, dark strip of film winding over its head, monocle and gold chain, plum-colored tuxedo jacket with scarlet bowtie, arms crossed in white gloves, violet sneakers.
```

### C 传奇

```text
Image 2 supplies the nine original fictional faces in the EXACT same row and column order. Translate into stylized fantasy manga heroes, expressive adult faces and short powerful athletic proportions with oversized shoes. Use fully clothed sports costumes that stop above the ankles so the entire soles of both shoes are seen. No real faces or other existing characters.
Top left: Proud silver-haired fantasy swordsman with long white hair in a top knot, severe slanted brows, blue turquoise and white knee-length embroidered tunic, short silver sword sheathed on back, arms folded in wide white sleeves, cyan sneakers.
Top center: Confident regal adult dancer with an ornate golden phoenix crown with red jewels and peony flowers in her black hair, red eyeshadow, gold dangling earrings, ornate crimson and gold embroidered sports tunic, matching red pleated shorts, hands tucked in wide sleeves, vermilion sneakers.
Top right: Bellowing beefy bearded gatekeeper with two curled black moustaches, gold helmet with two arched scarlet plumes and ruby headband, gold scale chestplate and bright red cape, gold fists raised, scarlet boots styled as court sneakers.
Middle left: Laughing DJ heroine with big hot pink twin hair buns, yellow star hair clip, chartreuse headphones, magenta tracksuit jacket with neon green hoodie, gold rap chain, clutching a dark microphone, hot pink sneakers.
Middle center: Weary old bald time wizard with drooping white brows, a long white beard, plum robe with dark prayer beads, black and white yin-yang clasp; holds a glowing jade hourglass in one hand, violet sneakers.
Middle right: Mysterious heroine, high black ponytail with green bangs falling over one eyebrow, silver mask protecting chin and nose, green tassels, black green martial outfit, wears fingerless gloves and displays a silver four-point star, emerald sneakers.
Bottom left: Energetic street basketball rookie with orange curly hair, white headband, small white bandage on cheek, wide toothy grin, bright orange sleeveless jersey and shorts with black liner, both hands grip a textured orange basketball, orange sneakers.
Bottom center: Fierce adult woman boxing champion with deep red ponytail and gold hoops, powerful eyeliner, red and gold Chinese silk athletic jacket, two oversized ruby boxing gloves, black trousers and crimson sneakers.
Bottom right: Calm white-haired prince with center-parted short hair, gold forehead jewel and attached gold circular cosmic halo, black gold uniform with broad ivory suspenders, purple ringed planet brooch, black gloves at hips and amethyst sneakers.
```

### D 道具

```text
Image 2 supplies the nine original animated objects in the EXACT same row and column order. Translate these faces into punchy full-body sports mascots. All characters are anthropomorphic objects, no human face. Each pair of sneakers chunky and very clearly separate.
Top left: King Basketball, an orange leather basketball head with vivid flame-shaped eyebrows, frown, miniature hoop with white net as crown, crimson fur-lined cape, royal blue basketball uniform, gold athlete gauntlets, red high-top sneakers.
Top center: Angry purple old television with two soft white rabbit ear aerials, bright electronic green face with jagged waveform mouth, pink bowtie, violet magician blazer over shorts, white gloves folded, violet sneakers.
Top right: Classic rounded golden radio microphone with shocked round eyes and singing mouth, red bowtie and black tuxedo jacket, white gloved hands gesturing like a conductor, glossy black sneakers.
Middle left: Violet armored little robot with bright yellow V-shaped head ornament, chunky purple shoulder plates and angry ivory eyes peering from a black visor, broad white suspenders over black chestplate, two big metal fists and purple metal sneaker boots.
Middle center: Red box of food for a head with a sunny fried egg, breaded chicken, broccoli and rice, short chopsticks planted in the food, stern scowl, blue and cream patterned knotted scarf, violet tracksuit, red court sneakers.
Middle right: Angry black and white movie clapperboard with open hinged striped top, glaring eyes and shouting face, tan jacket, red knotted scarf, one white mitt holding red megaphone, other clenched, brown sneakers.
Bottom left: Grumpy silver alarm clock head with two bells and winding knob on top, mustache shaped like black clock hands, gritted teeth, red bowtie, red vest, pale blue rolled sleeves, white gloves on hips, silver sneakers.
Bottom center: Menacing grape-colored swirling storm cloud with red eyes, furious zigzag white fangs. Two little red comic speech bubble-shaped emblems attached to the purple jacket shoulders with NO text, violet puffy fists, black pants and scarlet sneakers. NO floating objects.
Bottom right: Smirking silver alien in a spherical transparent blue astronaut helmet with a golden Saturn ring bolted around it, white and gold futuristic spacesuit with short cape, arms folded, cobalt sneakers.
```

### E 首领

```text
Image 2 supplies nine original fantasy cartoon bosses in the EXACT same row and column order. Render as highly expressive imposing full-body sports rivals. Wide grounded stance and defiant, mischievous scowls on these heroes, larger-than-life personalities. Make an entirely fictional cast.
Top left: Furiously yelling muscular white rooster with multilobed red comb, wide open yellow beak, striking heavy eyebrows and flared white neck feathers. Black and white vertically striped referee shirt with large chunky GOLDEN whistle at neck. Spread clenched white feather fists at his sides, red and black sneakers.
Top center: Monster basketball head made of deep red orange textured leather with an enraged open grin of huge triangular white fangs. A full orange hoop with torn net mounted askew on his head, black iron armor with steel rivets and dark steel gauntlets, red sneakers. 
Top right: Fuzzy yellow chick guarding its egg with a cracked ivory eggshell for a helmet, dark silver wraparound visor over its brow, orange beak open in battle cry. Tiny short wings clenched and raised on each side of white zigzag eggshell armor, yellow sneakers.
Middle left: Cartoon sound mixer with spiky magenta mohawk, silver DJ headphones, red rectangular sunglass frames, unnerving big toothy grin. Black studded jacket with sound mixing consoles for shoulder pads, leather fingerless gloves turning knobs on a DJ mixer at waist height, purple sneakers.
Middle center: Short stout angry movie director in black beret and dark sunglasses, large square jaw, bared teeth; cherry-red scarf, beige trench jacket, left fist on hip, other hand grips red megaphone. Black and cream sneakers.
Middle right: An intimidating grandfather clock made from golden bronze and mahogany with square columns, visible gold gears and angry blue face inside a round dial. A pair of little gold wings attached at shoulder height, bronze fists and bronze sneakers.
Bottom left: Forest green goblin with pointed ears and curling mint green misty hair and beard, huge angry grin of piano keyboard keys in place of teeth, wears necklace of dark beads, purple-black kimono, ready clenched fists, green sneakers.
Bottom center: Shining white and golden basketball armor colossus, a silver stern geometric android face with glowing cyan eyes, golden horned helmet with a miniature orange basketball embedded in the forehead. Bulky angular plate armor over strong metal legs, gold and white sneaker boots.
Bottom right: Mysterious purple hooded cosmic sorcerer, dark violet face with glowing golden eyes, gold orbit ring bolted to hood with tiny planets fastened to it, a golden star brooch. Folded gauntlets under purple and gold cape, deep purple sneakers. Keep the entire orbit ring and both shoes within frame.
```

### 通用结尾

```text
Output the nine flat isolated detailed full-body drawings on transparent alpha with very generous spacing. Do not include any background color, portrait squares, grid marks or cropped feet.
```

## 主菜单改名

[原菜单](../art/home.png)保留。[球出道菜单](../art/home-qcd.webp)以原菜单为唯一输入，用内置 `image_gen.imagegen` 局部改名，设置 `transparent_background=false`。主体为台上双手持球的蛋形吉祥物，后方保留鸡群、观众和追光舞台。此图专供独立版主菜单沿用原有图文按钮，不进入街机厅。

新旧均为 1671 × 941 像素。用 sharp 直接编码 WebP，参数为 `quality=94`、`effort=5`、`smartSubsample=true`，文件为 674,308 字节。对照原稿核对“球出道”三字、双手与篮球的接触、右上屏幕、角色和主色。下方“开始练习”“图鉴”“玩法”的文字、图标和位置保留。重绘后局部网点和衣褶纹理有细微变化。

### 主菜单提示词

```text
Use case: precision localized edit, text replacement. Keep this original 16:9 comic game menu illustration intact. Change ONLY the seven HUGE yellow characters in the old title in the UPPER LEFT, currently reading “练习时长” on the top and “两年半” below. Replace the entire old seven-character title with EXACTLY the following three Simplified Chinese characters in one prominent oversized line, left to right: “球出道”. The text to draw there is 球出道. No quotation marks, no added punctuation. Make all three very large, wide, dramatically forward slanted and bold, filling the entire previous title's space. Keep its bright lemon-yellow halftone fill, dark plum thick outer shape, slim ivory outside edge, orange extrusion, the crown on the top left, the small basketball and speed swoosh accent at the lower right; use the exact same comic lettering design as the input. Keep title in the same space, 1–45% x, 10–62% y. The third glyph must be 道.
Freeze the entire rest of the image, same linework, same geometry and same visual texture. No cropping, no reframing, retain edges. Keep ALL the other text EXACTLY identical as in reference including the little top left badge “国产独立游戏”, upper yellow comic burst “超现实 偶像练习生 综艺游戏！”, and most critically all 3 menu buttons “开始练习”, “图鉴”, “玩法” in the IDENTICAL positions, sizes, and shapes. Keep icons, highlights and hatching. Preserve the giant original fictional egg mascot holding the orange basketball on the right, its two gloved hands, feathers, face, costume, glowing stage, crowd, chickens and jumbotron screen EXACTLY. No sweat droplets, watermark or extra text. Do not redesign or redraw any other area. Output an edge-to-edge 16:9 full menu illustration.
```
