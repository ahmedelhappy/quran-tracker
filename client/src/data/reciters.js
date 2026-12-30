// The reciters. All of them read Hafs, like the mushaf shown here, and are recorded verse by verse, one
// MP3 each, that an <audio> element may play from another site. services/recitation/files.js builds the
// addresses, for two sources:
//   cdn.islamic.network   alquran.cloud's audio CDN
//   everyayah.com         behind BunnyCDN, with a max-age of some 300 days
//
//   id          stable: the reader's choice is saved under it
//   style       murattal | mujawwad | muallim. A qari recorded in two styles is two entries, never merged.
//               Tempo over the same 31 verses backs the labels: murattal 375–917 s, Husary's muallim
//               1116 s, mujawwad 1211–1342 s.
//   cdn         the bitrate SEGMENT of the path his files are under on the CDN, null when they are not
//               there. It differs from one reciter to the next (Abdul Basit's murattal answers 403 under
//               /128/ but is served under /64/ and /192/), and is not always the real bitrate (Ayyoub's
//               and Jibreel's "128" hold 64 kbps).
//   everyayah   his folder on everyayah.com. Without a `cdn` it is the only source. Beside one it is the
//               FALLBACK, for a verse the CDN has failed to give (services/recitation/versePlayer.js).
//   silenceMs   the digital silence every one of his files OPENS with: encoder delay, not the recording,
//               exact zeros ahead of the room tone. The next verse is started this much early
//               (services/recitation/handover.js), so that they play under the last instant of the verse
//               before instead of as a gap after it; being zeros, they add nothing to it. Each is the
//               SMALLEST run in 60 verses (Chrome's decoder, 2026-10-13), less 3 ms, so it never reaches
//               the room tone, let alone a word. Left out: LAME-tagged files, whose delay Chrome trims
//               itself (Afasy, Ayyoub, Jibreel, Maher…), and reciters whose runs go down to under 13 ms
//               (Husary's are 44 ms in 47 files of 60, but one is 8.9).
//   aka         other Latin spellings people search by
//
// `everyayah` beside a `cdn` is a claim: the SAME recording and encode, so that the fallback sounds like the
// first. Every such pair was proven, not assumed: on 31 verses (long, short and random ones), the MPEG
// frames are BYTE-IDENTICAL on both sources (2026-10-13). One known exception: Maher's 1:1 is another file
// on everyayah, 0.2 s longer. Where no identical folder exists it is null rather than "close enough":
//   - Husary's mujawwad: identical except its LONG verses (2:255, 2:282), another performance there,
//     10–24 s longer at 40 kbps.
//   - Shuraym: the same recording in another encode, and another 1:1 entirely.
//
// All 6236 verses of each can be had: every folder used here lists them in its MD5 manifest or, where it
// publishes none (Ghamdi, Basfar, Hudhaify, Suwayd), answered a HEAD for each, as did the two that are on
// the CDN alone. That sweep is why Husary's mujawwad plays from /64/: under /128/ the CDN answers 416 for
// 45:25–45:32, a hole a recitation would die in. One quirk on BOTH sources: 43:69 comes back as
// application/octet-stream; it is a valid MP3, and Chrome plays it.
//
// Rejected after checking, so that they aren't tried again blind:
//   - ar.minshawimujawwad (CDN): MISLABELLED, byte-identical to Minshawi's MURATTAL. The real mujawwad is
//     on everyayah alone.
//   - ar.ahmedajamy and ar.abdulsamad on the CDN: served as application/octet-stream. Ajmi plays from
//     everyayah's identical ketaballah folder instead; nothing establishes AbdulSamad's style.
//   - The "-2" editions (ar.alafasy-2…): the same recordings again.
//   - everyayah's Mustafa_Ismail_48kbps (4220 files missing), Menshawi_32kbps (303 missing),
//     Ibrahim_Akhdar_64kbps (empty), khalefa_al_tunaiji_64kbps (its 001001.mp3 is Minshawi's),
//     Parhizgar_48kbps (some files 18 kbps at 11 kHz), and the second Ajamy folder (another recording).
//   - alquran.cloud's surah-by-surah editions: a verse player can't address them.
//   - quran.com's audio (2026-09-22): fewer of these reciters, lower bitrates, and an API call per verse
//     just to learn a file's address.
export const RECITERS = [
  // Murattal
  { id: 'ar.alafasy',               nameEn: 'Mishary Rashid Al-Afasy',       nameAr: 'مشاري راشد العفاسي', style: 'murattal', cdn: '128',  everyayah: 'Alafasy_128kbps', aka: 'Alafasy Afasi Mishari' },
  { id: 'ar.husary',                nameEn: 'Mahmoud Khalil Al-Husary',      nameAr: 'محمود خليل الحصري', style: 'murattal', cdn: '128',  everyayah: 'Husary_128kbps', aka: 'Hussary Husari' },
  { id: 'ar.minshawi',              nameEn: 'Mohamed Siddiq El-Minshawi',    nameAr: 'محمد صديق المنشاوي', style: 'murattal', cdn: '128',  everyayah: 'Minshawy_Murattal_128kbps', aka: 'Minshawy Menshawi Minshawi' },
  { id: 'ar.abdulbasitmurattal',    nameEn: 'Abdul Basit Abdul Samad',       nameAr: 'عبد الباسط عبد الصمد', style: 'murattal', cdn: '192',  everyayah: 'Abdul_Basit_Murattal_192kbps', silenceMs: 13, aka: 'Abdulbasit Abdussamad Abdel Samad' },
  { id: 'ar.hudhaify',              nameEn: 'Ali Al-Hudhaify',               nameAr: 'علي بن عبدالرحمن الحذيفي', style: 'murattal', cdn: '128',  everyayah: 'Hudhaify_128kbps', silenceMs: 14, aka: 'Huthaifi Hudhaifi Huzaifi' },
  { id: 'ar.muhammadayyoub',        nameEn: 'Muhammad Ayyoub',               nameAr: 'محمد أيوب', style: 'murattal', cdn: '128',  everyayah: 'Muhammad_Ayyoub_64kbps', aka: 'Ayyub Ayub' },
  { id: 'ar.abdurrahmaansudais',    nameEn: 'Abdul Rahman Al-Sudais',        nameAr: 'عبد الرحمن السديس', style: 'murattal', cdn: '192',  everyayah: 'Abdurrahmaan_As-Sudais_192kbps', silenceMs: 11, aka: 'Sudais Abdurrahman' },
  { id: 'ar.saoodshuraym',          nameEn: 'Saud Al-Shuraim',               nameAr: 'سعود الشريم', style: 'murattal', cdn: '64',   everyayah: null, aka: 'Shuraym Shuraim Saood' },
  { id: 'ar.mahermuaiqly',          nameEn: 'Maher Al-Muaiqly',              nameAr: 'ماهر المعيقلي', style: 'murattal', cdn: '64',   everyayah: 'Maher_AlMuaiqly_64kbps', aka: 'Muaiqli Maaiqly Mueaqly' },
  { id: 'ar.shaatree',              nameEn: 'Abu Bakr Al-Shatri',            nameAr: 'أبو بكر الشاطري', style: 'murattal', cdn: '128',  everyayah: 'Abu_Bakr_Ash-Shaatree_128kbps', silenceMs: 24, aka: 'Shaatree Shatery' },
  { id: 'ar.ahmedajamy',            nameEn: 'Ahmed Al-Ajmi',                 nameAr: 'أحمد بن علي العجمي', style: 'murattal', cdn: null,   everyayah: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', aka: 'Ajamy Ajami' },
  { id: 'ar.abdullahbasfar',        nameEn: 'Abdullah Basfar',               nameAr: 'عبد الله بصفر', style: 'murattal', cdn: '192',  everyayah: 'Abdullah_Basfar_192kbps', silenceMs: 13, aka: 'Basfer' },
  { id: 'ar.hanirifai',             nameEn: 'Hani Al-Rifai',                 nameAr: 'هاني الرفاعي', style: 'murattal', cdn: '192',  everyayah: 'Hani_Rifai_192kbps', silenceMs: 12, aka: 'Rifaai Refai' },
  { id: 'ar.muhammadjibreel',       nameEn: 'Muhammad Jibreel',              nameAr: 'محمد جبريل', style: 'murattal', cdn: '128',  everyayah: 'Muhammad_Jibreel_64kbps', aka: 'Jibril Gebril' },
  { id: 'ar.ibrahimakhbar',         nameEn: 'Ibrahim Al-Akhdar',             nameAr: 'إبراهيم الأخضر', style: 'murattal', cdn: '32',   everyayah: 'Ibrahim_Akhdar_32kbps', silenceMs: 143, aka: 'Akhdar Akhbar' },
  { id: 'ar.aymanswoaid',           nameEn: 'Ayman Suwayd',                  nameAr: 'أيمن سويد', style: 'murattal', cdn: '64',   everyayah: 'Ayman_Sowaid_64kbps', silenceMs: 16, aka: 'Sowaid Swoaid Swed' },
  { id: 'ea.ghamdi',                nameEn: 'Saad Al-Ghamdi',                nameAr: 'سعد الغامدي', style: 'murattal', cdn: null,   everyayah: 'Ghamadi_40kbps', silenceMs: 26, aka: 'Ghamadi Ghamidi' },
  { id: 'ea.dossari',               nameEn: 'Yasser Al-Dosari',              nameAr: 'ياسر الدوسري', style: 'murattal', cdn: null,   everyayah: 'Yasser_Ad-Dussary_128kbps', aka: 'Dussary Dossari Dawsari' },
  { id: 'ea.qatami',                nameEn: 'Nasser Al-Qatami',              nameAr: 'ناصر القطامي', style: 'murattal', cdn: null,   everyayah: 'Nasser_Alqatami_128kbps', silenceMs: 12, aka: 'Alqatami Katami' },
  { id: 'ea.budair',                nameEn: 'Salah Al-Budair',               nameAr: 'صلاح البدير', style: 'murattal', cdn: null,   everyayah: 'Salah_Al_Budair_128kbps', aka: 'Budair Budayr' },
  { id: 'ea.juhany',                nameEn: 'Abdullah Al-Juhany',            nameAr: 'عبد الله عواد الجهني', style: 'murattal', cdn: null,   everyayah: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps', aka: 'Juhani Juhaynee Awad' },
  { id: 'ea.muhsinqasim',           nameEn: 'Abdul Muhsin Al-Qasim',         nameAr: 'عبد المحسن القاسم', style: 'murattal', cdn: null,   everyayah: 'Muhsin_Al_Qasim_192kbps', silenceMs: 11, aka: 'Abdulmuhsin Qassim' },
  { id: 'ea.qahtani',               nameEn: 'Khalid Al-Qahtani',             nameAr: 'خالد القحطاني', style: 'murattal', cdn: null,   everyayah: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps', aka: 'Qahtaanee Khaled' },
  { id: 'ea.matroud',               nameEn: 'Abdullah Al-Matrood',           nameAr: 'عبد الله المطرود', style: 'murattal', cdn: null,   everyayah: 'Abdullah_Matroud_128kbps', aka: 'Matroud' },
  { id: 'ea.bukhatir',              nameEn: 'Salah Bukhatir',                nameAr: 'صلاح بو خاطر', style: 'murattal', cdn: null,   everyayah: 'Salaah_AbdulRahman_Bukhatir_128kbps', aka: 'Bu Khatir Salaah' },
  { id: 'ea.alijaber',              nameEn: 'Ali Jaber',                     nameAr: 'علي جابر', style: 'murattal', cdn: null,   everyayah: 'Ali_Jaber_64kbps', silenceMs: 33, aka: 'Jabir' },
  { id: 'ea.faresabbad',            nameEn: 'Fares Abbad',                   nameAr: 'فارس عباد', style: 'murattal', cdn: null,   everyayah: 'Fares_Abbad_64kbps', silenceMs: 25, aka: 'Faris' },
  { id: 'ea.tablawi',               nameEn: 'Mohamed Al-Tablawi',            nameAr: 'محمد محمود الطبلاوي', style: 'murattal', cdn: null,   everyayah: 'Mohammad_al_Tablaway_128kbps', silenceMs: 25, aka: 'Tablaway Tablawy' },
  { id: 'ea.banna',                 nameEn: 'Mahmoud Ali Al-Banna',          nameAr: 'محمود علي البنا', style: 'murattal', cdn: null,   everyayah: 'mahmoud_ali_al_banna_32kbps', aka: 'Albanna' },
  { id: 'ea.neana',                 nameEn: 'Ahmed Nuaina',                  nameAr: 'أحمد نعينع', style: 'murattal', cdn: null,   everyayah: 'Ahmed_Neana_128kbps', silenceMs: 37, aka: 'Neana Naina' },
  // Mujawwad
  { id: 'ar.husarymujawwad',        nameEn: 'Mahmoud Khalil Al-Husary',      nameAr: 'محمود خليل الحصري', style: 'mujawwad', cdn: '64',   everyayah: null, aka: 'Hussary Husari' },
  { id: 'ea.abdulbasitmujawwad',    nameEn: 'Abdul Basit Abdul Samad',       nameAr: 'عبد الباسط عبد الصمد', style: 'mujawwad', cdn: null,   everyayah: 'Abdul_Basit_Mujawwad_128kbps', silenceMs: 38, aka: 'Abdulbasit Abdussamad Abdel Samad' },
  { id: 'ea.minshawimujawwad',      nameEn: 'Mohamed Siddiq El-Minshawi',    nameAr: 'محمد صديق المنشاوي', style: 'mujawwad', cdn: null,   everyayah: 'Minshawy_Mujawwad_192kbps', silenceMs: 11, aka: 'Minshawy Menshawi Minshawi' },
  // Muallim (teaching)
  { id: 'ea.husarymuallim',         nameEn: 'Mahmoud Khalil Al-Husary',      nameAr: 'محمود خليل الحصري', style: 'muallim', cdn: null,   everyayah: 'Husary_Muallim_128kbps', silenceMs: 39, aka: 'Hussary Husari teacher' },
];

export const RECITER_STYLES = ['murattal', 'mujawwad', 'muallim'];

const BY_ID = new Map(RECITERS.map((reciter) => [reciter.id, reciter]));

// A saved id this list doesn't know (renamed, removed, tampered with) is not an error: the reader gets the
// first one.
export const resolveReciterId = (id) => (BY_ID.has(id) ? id : RECITERS[0].id);
export const getReciter = (id) => BY_ID.get(resolveReciterId(id));
