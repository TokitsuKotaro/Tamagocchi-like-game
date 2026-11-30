# 設計ドキュメント（DESIGN.md）

## 1. システム構成とコスト方針
- API Gatewayは使用せず、**Lambda Function URLs**（CORS設定あり）でフロントエンドと通信する。
- DynamoDBは永続無料枠（25 RCU / 25 WCU）に収めるため、**Provisioned Mode（RCU: 1, WCU: 1〜5）**、PITR無効で作成する。
- 認証は簡易化のため、`userId`（例: `daughter-01`）をURLクエリまたはlocalStorageで保持し、リクエストヘッダ等で送信する。

---

## 2. DynamoDB テーブル設計
- **Table Name**: `HenshinTamagoTable`
- **Partition Key**: `userId` (String)

```json
{
  "userId": "daughter-01",
  "currentPet": {
    "name": "ぷにちゃん",
    "stage": "baby",
    "speciesId": "baby_01",
    "hunger": 4,
    "happiness": 5,
    "poopCount": 0,
    "weight": 6,
    "sick": false,
    "sickSince": null,
    "dead": false,
    "points": {
      "sea": 3,
      "land": 1,
      "magic": 0,
      "active": 2,
      "gentle": 4
    },
    "bornAt": 1795380000,
    "lastUpdatedAt": 1795382820
  },
  "encyclopedia": [
    "adult_sea_fish",
    "adult_land_trex"
  ],
  "events": [
    { "id": "1795380000-1-ab12cd", "at": 1795380000, "type": "hungry" },
    { "id": "1795381000-2-ef34gh", "at": 1795381000, "type": "sick" },
    { "id": "1795382000-3-ij56kl", "at": 1795382000, "type": "died" }
  ],
  "lastSeenAt": 1795382820
}
```

`weight` / `sick` / `sickSince` / `dead` は後から追加されたフィールド。古いセーブデータには存在しないため、読み込み時に `normalizePet`（TS）/ `normalize_pet`（Python）で補完する（`weight=5`, `sick=false`, `sickSince=null`, `dead=false`）。

`events` / `lastSeenAt` も後から追加されたフィールド。古いセーブデータには存在しないため、`normalizeData`（TS）/ `normalize_data`（Python）で補完する（`events=[]`, `lastSeenAt=now`）。

---

## 3. API 仕様（Lambda Function URL）

| Method | Path | 概要 |
| :--- | :--- | :--- |
| `GET` | `/pet?userId={id}` | 現在の状態を取得。取得時に `now - lastUpdatedAt` から遅延評価を実行し、更新があればDB保存して返す。 |
| `POST` | `/pet/action` | お世話アクションを実行。Body: `{ "userId": "...", "action": "feed_sea" \| "feed_land" \| "feed_magic" \| "play" \| "pet" \| "clean" \| "medicine" }` |
| `POST` | `/pet/reset` | 新しいタマゴ（`egg_01`）からやり直す。`encyclopedia` は維持する。 |
| `POST` | `/pet/seen` | イベントを既読にする。Body: `{ "userId": "..." }`。`lastSeenAt = now` を保存して返す。 |

---

## 4. 遅延評価ロジック（時間経過）
アプリ起動時・アクション実行時に `elapsedHours = (now - lastUpdatedAt) / 3600` を計算する。

- **空腹度（`hunger`: 0〜5）**：2時間ごとに `-1`（下限 0）
- **ごきげん（`happiness`: 0〜5）**：3時間ごとに `-1`（下限 0）
- **うんち（`poopCount`: 0〜3）**：4時間ごとに `+1`（上限 3）
- **体重（`weight`: 1〜15）**：12時間ごとに `-1`（下限 1）。ごはんで `+1`、あそぶと `-1`。初期値 5。
- **病気（`sick` / `sickSince`）**：以下のいずれかで発症する。
  - `hunger == 0`
  - `poopCount >= 3`
  - `weight >= 12`（ふとりすぎ）
  - 発症時に `sickSince` を記録する。病気中は進化しない。
  - **発症時刻は「実際に閾値を超えた時刻」を推定して記録する**（例: `hunger` が 2→0 になるのは `lastUpdatedAt + 2 * HUNGER_DECAY_SECONDS`）。これにより、アプリを開いていない間に病気→死亡が発生しても、正しい時刻でイベントを記録できる。
- **死亡（`dead`）**：病気のまま24時間経過すると `dead = true` になる。死亡後は時間経過・アクションの影響を受けない。
- **死亡判定**：`hunger == 0` の場合は「おなかぺこぺこ」のアニメーション・吹き出しを表示するのみ（病気にはなるが、即死はしない）。

### 体重の目安
| weight | ラベル |
| :--- | :--- |
| 1〜4 | やせぎみ |
| 5〜8 | ふつう |
| 9〜11 | ふとりぎみ |
| 12〜15 | ふとりすぎ（病気になる） |

### 病気と死の流れ
1. 空腹・うんち放置・太りすぎのいずれかで `sick = true` になる。
2. 病気中は進化が止まり、画面に「ぐあいが わるいよ…」と「おくすり」ボタンが表示される。
3. `medicine` アクションで `sick = false` / `sickSince = null` に戻る。
4. 病気のまま24時間経過すると `dead = true` になり、「おほしさまに なったよ」画面が表示される。
5. 「あたらしい タマゴを むかえる」で `reset` を実行し、新しいタマゴからやり直す（図鑑は維持）。

---

## 4.1 イベントログと「おるすばん レポート」
アプリを開いていない間に何が起きたかを、子どもが後から追えるようにするための仕組み。

### 記録するイベント（`PetEvent`）
| type | 意味 | `at` の決め方 |
| :--- | :--- | :--- |
| `hungry` | 空腹が0になった | `lastUpdatedAt + hunger * HUNGER_DECAY_SECONDS` |
| `poop_full` | うんちが上限に達した | `lastUpdatedAt + (MAX_POOP - poopCount) * POOP_INTERVAL_SECONDS` |
| `sick` | 病気になった | 発症時刻（上記の推定値） |
| `died` | お星さまになった | `sickSince + SICK_DEATH_SECONDS` |
| `evolved` | 進化した | `now`（進化判定を実行した時刻） |

- `events` は最大30件（`MAX_EVENTS`）。古いものから捨てる。
- `lastSeenAt` より新しいイベントが「未読」。
- アプリ起動時に未読イベントがあれば「おるすばん レポート」モーダルを表示する。
- 「わかった！」を押すと `POST /pet/seen`（ローカル版は `markSeen`）で `lastSeenAt = now` を保存し、未読を消す。
- 死亡時はレポートを先に表示し、閉じてから「おほしさまに なったよ」を表示する（重ならないようにする）。

---

## 5. 進化ルール（全14種）

| Stage | 進化条件 | 分岐ルール |
| :--- | :--- | :--- |
| `egg` → `baby` | タマゴを3回なでる（`gentle >= 3`）または10分経過 | 固定：`baby_01`（ぷにっこ） |
| `baby` → `child` | 誕生から12時間経過 | `sea` / `land` / `magic` の最大値で分岐<br>・`child_sea`（しずくっこ）<br>・`child_land`（もふっこ）<br>・`child_magic`（ほしっこ） |
| `child` → `adult` | 誕生から36時間経過 | 系統ごとに `active` vs `gentle` の差分で分岐（後述） |

### おとな（adult）分岐詳細
- **うみ系統 (`child_sea`)**
  - `gentle - active >= 2`: `adult_sea_fish`（ニジイロさかな）
  - `active - gentle >= 2`: `adult_sea_shark`（かっこいいサメ）
  - それ以外（バランス）: `adult_sea_seal`（にこにこアザラシ）
- **りく系統 (`child_land`)**
  - `gentle - active >= 2`: `adult_land_panda`（もふもふレッサーパンダ）
  - `active - gentle >= 2`: `adult_land_trex`（ガオガオきょうりゅう）
  - それ以外（バランス）: `adult_land_tricera`（ツノツノトリケラ）
- **ふしぎ系統 (`child_magic`)**
  - `gentle - active >= 2`: `adult_magic_fairy`（プリンセスようせい）
  - `active - gentle >= 2`: `adult_magic_dragon`（そらとぶドラゴン）
  - それ以外（のんびり）: `adult_magic_ghost`（ねむねむおばけ）

### 生き物ごとの動き・あそび
フロントエンドでは `speciesId` に応じて待機・移動アニメーションと「あそぶ」時の道具・エフェクトを切り替える。進化やお世話ポイントの判定には影響しない。

### 成長ゲージ
`bornAt` からの経過時間と、現在の `stage` に応じた進化に必要な時間から、進化までの残り時間と進捗（0〜1）を計算する（`growthInfo`）。

| stage | 進化に必要な時間 | ラベル |
| :--- | :--- | :--- |
| `egg` | 10分（または gentle >= 3） | うまれるまで |
| `baby` | 12時間 | へんしんまで |
| `child` | 36時間 | おとなに なるまで |
| `adult` | — | おとなに なったよ |

### 音・バイブレーション
`frontend/public/assets/sounds/*.ogg` に効果音を配置し、`src/services/sound.ts` の `playSound` で再生する。`navigator.vibrate` でバイブレーションも行う。右上の 🔊/🔇 ボタンでミュートを切り替えられ、設定は `localStorage`（`henshin-tamago:muted`）に保存される。

| 効果音 | タイミング |
| :--- | :--- |
| `pet` | なでる |
| `feed` | ごはん |
| `play` | あそぶ |
| `clean` | おそうじ |
| `medicine` | おくすり |
| `evolve` | 進化したとき |
| `sick` | 病気になった瞬間 |
| `death` | 死亡したとき |
| `tap` | 汎用タップ |
| `poop` | うんち出現 |

| 生き物 | しぐさ・あそび |
| :--- | :--- |
| タマゴ | ゆらゆらゆれる |
| あかちゃん | ぷにぷにゆれる・ぬいぐるみ |
| しずくっこ | およぐ・あわあわ |
| もふっこ | ぴょんぴょんはねる |
| ほしっこ | ふわふわうかぶ・きらきら |
| ニジイロさかな | にじいろにおよぐ・あわをおいかける |
| サメ | すいすいすすむ・おさかなをおいかける |
| アザラシ | からだをゆらす・たまをぽんぽん |
| レッサーパンダ | しっぽをふる・たけであそぶ |
| きょうりゅう | どしんとあるく・ガオー |
| トリケラ | つのをゆらす・つのをふりふり |
| ようせい | はねてとぶ・ほしであそぶ |
| ドラゴン | そらをとぶ・ひとっとび |
| おばけ | ふわふわただよう・くるりとまわる |