'use strict';
// Shared by the hall generator and the server. Each entry is a playable rules
// adapter, not a second catalog entry. Keep the engine imports lazy.
const games={
  rummikub:require('./online-rummikub.cjs'),
  rail:require('./online-rail.cjs'),
  museum:require('./online-museum.cjs'),
  flood:require('./online-flood.cjs'),
  spy:require('./online-spy.cjs'),
  captain:require('./online-captain.cjs'),
  highrise:require('./online-highrise.cjs'),
  pawpark:require('./online-pawpark.cjs'),
  yacht:require('./online-yacht.cjs'),
  colorcode:require('./online-colorcode.cjs'),
  accord:require('./online-accord.cjs'),
  probe:require('./online-probe.cjs'),
  planes:require('./online-planes.cjs'),
  ...require('./online-arena-games.cjs'),
  hexland:require('./online-hexland.cjs'),
  rainbow:require('./online-rainbow.cjs'),
  ...require('./online-extra.cjs'),
  ...require('./online-boards.cjs'),
  ...require('./online-tiles.cjs'),
  ...require('./online-cards.cjs'),
  ...require('./online-classic.cjs'),
  ...require('./online-tokens.cjs'),
  ...require('./online-partners.cjs'),
  ...require('./online-tricks.cjs'),
  ...require('./online-puzzles.cjs'),
  ...require('./online-sports.cjs'),
  ...require('./online-live.cjs'),
  ...require('./online-strategy.cjs'),
  ...require('./online-coop.cjs'),
  ...require('./online-shared.cjs')
};
module.exports=games;
