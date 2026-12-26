import { ArrowRight, Camera, FileCheck2, Images, Mic, Phone, Play, RotateCw, Scale, ShoppingBasket, Snowflake, Sprout, Truck, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { api, type Crop, type GradeableCrop, type GradeCropResult, type JoinPoolResult, type MarketLot, type VoiceInteractResponse } from "../api/client";
import { AnswerCard, ElapsedSeconds } from "../components/AnswerCard";
import { CameraDialog, downscalePhoto, isPhone } from "../components/CameraCapture";
import { isUnanswered } from "../lib/answer";
import { cn, num } from "../lib/format";
import { useCopy } from "../lib/i18n";
import { riverLine } from "../lib/river";
import { navigate, replace } from "../lib/router";
import { englishSummary } from "../lib/summary";
import { refreshPools, setState, useAppState, type Lang } from "../state/store";
import { Bar, SelectField } from "../story/parts";
import { STORY_PRESETS } from "../story/presets";
import { cropName, placeName, whoName } from "../story/words";
import { adviceLine, adviceOf } from "./advice";
import { useAsk, useConsent, useMic, type MicProblem, type Question } from "./ask";
import { turnedDown, useAct, useDesk, useSeat } from "./desk";
import { Actions, Amount, Box, Chips, Detail, Facts, Group, Listen, Main, Note, NotYet, ProblemNote, Quiet, Quote, Row, Second, Split, Tag, Text, TextField } from "./kit";
import { aKilo, cropWord, gradeName, kilos, money, offersOn, percent } from "./say";
import { Page, Shell } from "./Shell";

const COPY = {
  en: {
    ask: "Ask", sales: "My sales", title: "What do you want to know?", tap: "Tap once, then speak in Bangla or your own dialect", mic: "Speak your question",
    listening: "Listening. Speak now.", stop: "Tap again when you finish.", type: "Or type it", example: "10 maund of potatoes, the trader offers 12 taka", send: "Ask",
    photo: "Grade your crop with a photo", photoMore: "Potato, chili or brinjal. It cannot grade rice yet.", tryOne: "Try an example question", tryMore: "Five recorded questions, five districts",
    offers: (kg: string, n: number) => `${kg}, ${n} offer${n === 1 ? "" : "s"}`, best: "a kilo, best",
    other: "Ask something else", back: "Back", asked: "You asked", heard: (what: string) => `We heard: ${what}`, trader: (price: string) => ` The trader offers ${price}.`, maund: (n: string, kg: string) => `${n} maund (${kg})`,
    wrong: "Not right? Change it", advice: "Our advice", estimate: "Estimate",
    storeHow: "Your union co-op can book the space for you.", noPool: "No shared truck near you is taking this crop yet.",
    forYour: (kg: string) => `For your ${kg}.`, more: (tk: string) => ` That is ${tk} more than the trader offers.`, less: (tk: string) => ` The trader offers ${tk} more than this.`,
    listen: "Listen to the answer", listenPage: "Listen to this page", choices: "What each choice may pay you", oTruck: "Shared 5-ton truck", oBest: "Your best offer now", oTrader: "Sell to the trader (Faria)", oStore: (days: string) => `Cold storage, ${days} days`,
    truckLine: (net: string, freight: string) => `${net} after freight (${freight}), fees and loss`, bestLine: (who: string, price: string) => `${who}, ${price}. A real offer, not an estimate.`,
    traderLow: (price: string, floor: string) => `${price}, below the ${floor} it costs to grow`, storeLine: (then: string, less: string) => `${then} by then, less ${less} for storage, transport and spoilage`,
    how: "How we worked this out", howMore: "Prices, sources and the full answer", compare: "Compare other buyers", compareMore: "Estimated prices, not real offers",
    useful: "Was this advice useful?", yes: "Yes", no: "No", thanks: "Thank you. Your answer helps us make the advice better.",
    join: "Join the shared truck", self: "Sell to buyers myself",
    flood: (pct: string) => `Chance of a dam breach in the next 72 hours: ${pct}`, floodCalm: "Cut your rice at the normal time.", floodSoon: "Cut your rice as early as you can.",
    working: "Working out your answer", workingMore: "We are comparing buyers, trucks and cold storage. Keep this page open.",
    askBack: "How much, and where from?", askBackMore: "Tell us a little more", know: (crop: string) => `We know the crop is ${crop}. Tell us the amount and your upazila.`, tell: "Tell us the crop, the amount and your upazila.", reply: "Your answer", replyExample: "10 maund, Pirgachha", replySend: "Send",
    busy: "Many people are asking right now", busyMore: (s: number) => (s > 0 ? `We kept your question. You can send it again in ${s} seconds.` : "We kept your question. You can send it again now."), wait: (s: number) => `Send again in ${s} s`, again: "Send again",
    silent: "We could not answer this time", silentMore: "The server is not answering. Your question is still here. If it is urgent, call the farm helpline on 16123.", retry: "Try again", call: "Call 16123",
    refused: "We could not take this question", farming: "We only answer farming questions", farmingMore: "Ask about crops, pests, selling or storing.",
    general: "General advice, not checked", generalMore: "We have no checked information on this. Ask your upazila agriculture office, or call 16123.",
    micNo: { blocked: ["The microphone is blocked", "Allow it in your browser’s settings, or type your question."], none: ["This browser cannot listen", "Type your question, or open this page in Chrome or Edge."], failed: ["We could not hear you", "Tap the microphone to try again, or type your question."] } satisfies Record<MicProblem, [string, string]>,
    before: "Before you ask", consent: "We use your words and photo only for this advice. Names, phone and ID numbers are hidden and erased within 24 hours. Your voice and photo are not saved. If you are online, your browser’s speech service hears the question.", agree: "I agree", notNow: "Not now",
    examples: "Example questions", examplesMore: "Real dialects, recorded for the demo. Choose one to see its answer.",
    cropQ: "What will you photograph?", width: "How wide is the picture?", widths: { "0": "I do not know", "150": "15 cm, close up", "300": "30 cm, a handful", "600": "60 cm, a crate", "1500": "1.5 m, a heap" }, widthMore: "This helps us judge the size.",
    photoTitle: "Grade your crop with a photo", photoHow: "Spread the crop on a plain sheet in even light, and fill the picture with it.", take: "Take a photo", gallery: "Choose a photo", sample: "See a sample result", grading: "Looking at your photo", gradingMore: "This takes a few seconds.",
    looks: (crop: string, grade: string) => `Your ${crop} look like ${grade}`, sampleTitle: "Sample potatoes: grade A", sampleMore: "This is not your crop. It only shows what a result looks like.", sampleTag: "Sample",
    shows: "What the photo shows", size: "Same size", bruise: "Bruises", within: "Within the 3% limit", rot: "Risk of rot", moisture: "Moisture", assumed: "Assumed, not measured", alt: "The photo you took, with each piece the app found outlined",
    earn: (grade: string, pct: string, crop: string) => `${grade} can earn more: an estimated ${pct} over ungraded ${crop}.`, putUp: "Put them up for sale", another: "Take another photo", yours: "Take a photo of yours", noGrade: "We could not grade this photo",
    joinQ: "Join this truck?", youGet: "You get about", yourCrop: "Your crop", from: "Truck leaves from", now: "On it now", nowLine: (on: string, of: string, n: number) => `${on} of ${of} kg, ${n} farmers`, buyer: "Likely buyer", leaves: "Leaves", when: "When full, or after 8 hours if 80% full",
    same: (crop: string) => `Are these the ${crop} you have on sale?`, sameMore: "Take them off sale first. Do not promise the same crop twice.", see: "See that sale",
    fine: "This is an estimate. The buyer and price are fixed when the truck leaves, and you may get less. After you join, you cannot take your crop off in the app.", held: "The money is held when the truck leaves. This demo has no step yet for paying it out.",
    joinWith: (kg: string) => `Join with ${kg}`, notYet: "Not yet",
    place: (kg: string) => `Your ${kg} has a place on the truck`, placeMore: (on: string, of: string) => `It now has ${on} of ${of} kg. When it leaves, the buyer and price show in My sales.`, left: "The truck is full and has left", leftMore: "The buyer and price are fixed now.",
    already: "You are already on this truck", alreadyMore: (kg: string) => `Your ${kg} is counted. Nothing was added again.`, seeSales: "See it in My sales",
    not: "You were not added to the truck", why: { far: "It is more than 5 km from you. You can still sell to buyers.", grade: "Grade C cannot go on a shared truck. You can still sell to buyers.", left: "It has already left. You can still sell to buyers.", crop: "It carries another crop. You can still sell to buyers." }, putUpFor: "Put them up for sale",
    pTrader: "The trader’s offer", pGrower: "Farm price today", pWhole: "Dhaka wholesale price", pRetail: "Dhaka shop price", pMark: "Added between farm and shop", prices: "Prices we compared", pricesNote: "Our own estimates for today, not quotes.",
    storage: "Cold storage near you", sName: "Store", sRent: "Rent", sOpen: "Space open to farmers", sBreak: "It pays only if the price reaches",
    weather: "Weather and loan", rain: "Rain in the next 72 hours", score: "Credit score", loan: "Loan you may get", noLoan: "None yet", full: "The full answer", noBuyers: "We could not get other buyers’ prices", away: (km: string) => `${km} km away`, gets: (kg: string) => `for ${kg}`, below: "Below your cost",
  },
  bn: {
    ask: "জিজ্ঞাসা", sales: "আমার বিক্রি", title: "কী জানতে চান?", tap: "মাইকে একবার চাপুন, তারপর নিজের ভাষায় বলুন", mic: "মুখে প্রশ্ন করুন",
    listening: "শুনছি। বলুন।", stop: "বলা শেষ হলে আবার চাপুন।", type: "অথবা লিখুন", example: "১০ মণ আলু, ফড়িয়া ১২ টাকা বলছে", send: "জিজ্ঞাসা করুন",
    photo: "ছবি তুলে ফসলের মান দেখুন", photoMore: "আলু, মরিচ বা বেগুন। ধানের মান এখনো দেখা যায় না।", tryOne: "নমুনা প্রশ্ন শুনে দেখুন", tryMore: "পাঁচ জেলার পাঁচটি রেকর্ড করা প্রশ্ন",
    offers: (kg: string, n: number) => `${kg}, ${num(n, "bn")}টি দর`, best: "কেজিপ্রতি, সর্বোচ্চ",
    other: "অন্য প্রশ্ন করুন", back: "পেছনে যান", asked: "আপনি জানতে চেয়েছেন", heard: (what: string) => `আমরা শুনেছি: ${what}`, trader: (price: string) => ` ফড়িয়া বলছেন ${price}।`, maund: (n: string, kg: string) => `${n} মণ (${kg})`,
    wrong: "ভুল হয়েছে? ঠিক করুন", advice: "আমাদের পরামর্শ", estimate: "আনুমানিক হিসাব",
    storeHow: "ইউনিয়নের সমবায় আপনার জন্য জায়গা বুক করতে পারে।", noPool: "কাছাকাছি কোনো যৌথ ট্রাক এখনো এই ফসল নিচ্ছে না।",
    forYour: (kg: string) => `আপনার ${kg}র জন্য।`, more: (tk: string) => ` ফড়িয়ার দামের চেয়ে ${tk} বেশি।`, less: (tk: string) => ` ফড়িয়া এর চেয়ে ${tk} বেশি দিচ্ছেন।`,
    listen: "উত্তরটি শুনুন", listenPage: "পাতাটি শুনুন", choices: "কোন পথে কত টাকা পেতে পারেন", oTruck: "৫ টনের যৌথ ট্রাক", oBest: "এখন আপনার সেরা দর", oTrader: "ফড়িয়ার কাছে বিক্রি", oStore: (days: string) => `হিমাগার, ${days} দিন`,
    truckLine: (net: string, freight: string) => `ভাড়া (${freight}), ফি ও পচন বাদে ${net}`, bestLine: (who: string, price: string) => `${who}, ${price}। আসল দর, আনুমানিক নয়।`,
    traderLow: (price: string, floor: string) => `${price}, যা ${floor} উৎপাদন খরচের চেয়ে কম`, storeLine: (then: string, less: string) => `তখনকার দাম ${then}; হিমাগার, পরিবহন ও পচনে বাদ যাবে ${less}`,
    how: "হিসাবটা কীভাবে হলো", howMore: "দাম, সূত্র ও পুরো উত্তর", compare: "অন্য ক্রেতাদের দাম দেখুন", compareMore: "আনুমানিক দাম, আসল দর নয়",
    useful: "পরামর্শটি কি কাজে লাগল?", yes: "হ্যাঁ", no: "না", thanks: "ধন্যবাদ। আপনার মতামত পরামর্শ আরও ভালো করতে সাহায্য করবে।",
    join: "যৌথ ট্রাকে যোগ দিন", self: "নিজেই ক্রেতার কাছে বেচব",
    flood: (pct: string) => `আগামী ৭২ ঘণ্টায় বাঁধ ভাঙার সম্ভাবনা ${pct}`, floodCalm: "স্বাভাবিক সময়েই ধান কাটুন।", floodSoon: "যত তাড়াতাড়ি পারেন ধান কেটে ফেলুন।",
    working: "আপনার উত্তর তৈরি হচ্ছে", workingMore: "ক্রেতা, ট্রাক আর হিমাগার মিলিয়ে দেখা হচ্ছে। পাতাটি খোলা রাখুন।",
    askBack: "কতটুকু, আর কোথাকার?", askBackMore: "আরেকটু বলুন", know: (crop: string) => `ফসল ${crop}, তা বুঝেছি। পরিমাণ আর উপজেলা বলুন।`, tell: "ফসল, পরিমাণ আর উপজেলা বলুন।", reply: "আপনার উত্তর", replyExample: "১০ মণ, পীরগাছা", replySend: "পাঠান",
    busy: "এখন অনেকে প্রশ্ন করছেন", busyMore: (s: number) => (s > 0 ? `আপনার প্রশ্নটি রাখা আছে। ${num(s, "bn")} সেকেন্ড পর আবার পাঠাতে পারবেন।` : "আপনার প্রশ্নটি রাখা আছে। এখন আবার পাঠাতে পারেন।"), wait: (s: number) => `${num(s, "bn")} সেকেন্ড পর পাঠান`, again: "আবার পাঠান",
    silent: "এবার উত্তর দেওয়া গেল না", silentMore: "সার্ভার সাড়া দিচ্ছে না। আপনার প্রশ্নটি এখানেই আছে। জরুরি হলে কৃষি কল সেন্টারে ১৬১২৩ নম্বরে ফোন করুন।", retry: "আবার চেষ্টা করুন", call: "১৬১২৩ নম্বরে ফোন করুন",
    refused: "প্রশ্নটি নেওয়া গেল না", farming: "আমরা শুধু কৃষির প্রশ্নের উত্তর দিই", farmingMore: "চাষাবাদ, রোগ-পোকা, বেচাকেনা বা সংরক্ষণ নিয়ে প্রশ্ন করুন।",
    general: "সাধারণ পরামর্শ, যাচাই করা নয়", generalMore: "এ বিষয়ে আমাদের কাছে যাচাই করা তথ্য নেই। উপজেলা কৃষি অফিসে জেনে নিন, বা ১৬১২৩ নম্বরে ফোন করুন।",
    micNo: { blocked: ["মাইক বন্ধ আছে", "ব্রাউজারের সেটিংসে গিয়ে মাইক চালু করুন, নয়তো প্রশ্নটি লিখুন।"], none: ["এই ব্রাউজার কথা শুনতে পারে না", "প্রশ্নটি লিখুন, নয়তো ক্রোম বা এজে পাতাটি খুলুন।"], failed: ["কথা শোনা গেল না", "আবার মাইকে চাপুন, নয়তো প্রশ্নটি লিখুন।"] } satisfies Record<MicProblem, [string, string]>,
    before: "প্রশ্ন করার আগে", consent: "আপনার কথা ও ছবি শুধু এই পরামর্শের জন্য ব্যবহার হবে। নাম, ফোন ও এনআইডি নম্বর লুকানো থাকে, ২৪ ঘণ্টার মধ্যে মুছেও যায়। কণ্ঠস্বর ও ছবি জমা রাখা হয় না। ইন্টারনেট থাকলে ব্রাউজারের ভয়েস সেবা প্রশ্নটি শোনে।", agree: "আমি রাজি", notNow: "এখন না",
    examples: "নমুনা প্রশ্ন", examplesMore: "আসল আঞ্চলিক ভাষা, ডেমোর জন্য রেকর্ড করা। একটি বেছে উত্তর দেখুন।",
    cropQ: "কিসের ছবি তুলবেন?", width: "ছবিটি কতটা চওড়া?", widths: { "0": "জানি না", "150": "১৫ সেমি, খুব কাছে", "300": "৩০ সেমি, এক মুঠো", "600": "৬০ সেমি, এক ঝুড়ি", "1500": "দেড় মিটার, এক গাদা" }, widthMore: "এতে মাপ বোঝা সহজ হয়।",
    photoTitle: "ছবি তুলে ফসলের মান দেখুন", photoHow: "একরঙা ত্রিপলে ফসল ছড়িয়ে সমান আলোতে ছবি তুলুন। ছবিজুড়ে যেন ফসলই থাকে।", take: "ছবি তুলুন", gallery: "ছবি বেছে নিন", sample: "নমুনা ফলাফল দেখুন", grading: "আপনার ছবি দেখা হচ্ছে", gradingMore: "কয়েক সেকেন্ড লাগবে।",
    looks: (crop: string, grade: string) => `আপনার ${crop} ${grade}ের মনে হচ্ছে`, sampleTitle: "নমুনা আলু: ‘এ’ গ্রেড", sampleMore: "এটি আপনার ফসল নয়। ফলাফল কেমন হয়, শুধু সেটাই দেখানো হচ্ছে।", sampleTag: "নমুনা",
    shows: "ছবিতে যা দেখা গেছে", size: "এক মাপের", bruise: "আঘাতের দাগ", within: "৩% সীমার মধ্যে", rot: "পচনের ঝুঁকি", moisture: "আর্দ্রতা", assumed: "ধরে নেওয়া, মাপা নয়", alt: "আপনার তোলা ছবি, যেখানে পাওয়া প্রতিটি ফসলের চারদিকে দাগ দেওয়া",
    earn: (grade: string, pct: string, crop: string) => `${grade}ের দাম বেশি হতে পারে: গ্রেড ছাড়া ${crop}ের চেয়ে আনুমানিক ${pct} বেশি।`, putUp: "বিক্রির জন্য দিন", another: "আবার ছবি তুলুন", yours: "নিজের ফসলের ছবি তুলুন", noGrade: "ছবিটি দেখে মান বোঝা গেল না",
    joinQ: "এই ট্রাকে যোগ দেবেন?", youGet: "আপনি পাবেন প্রায়", yourCrop: "আপনার ফসল", from: "কোথা থেকে ছাড়বে", now: "এখন আছে", nowLine: (on: string, of: string, n: number) => `${of}-এর মধ্যে ${on} কেজি, ${num(n, "bn")} জন কৃষক`, buyer: "সম্ভাব্য ক্রেতা", leaves: "কখন ছাড়বে", when: "ভরে গেলে, নয়তো ৮০% ভরা থাকলে ৮ ঘণ্টা পর",
    same: (crop: string) => `এগুলো কি বিক্রির জন্য দেওয়া সেই ${crop}ই?`, sameMore: "তাহলে আগে বিক্রি বন্ধ করুন। একই ফসল দুই জায়গায় দেবেন বলে কথা দেবেন না।", see: "বিক্রিটি দেখুন",
    fine: "এটি আনুমানিক হিসাব। ট্রাক ছাড়ার সময় ক্রেতা ও দাম চূড়ান্ত হয়, টাকা তখন কমও হতে পারে। যোগ দেওয়ার পর অ্যাপ থেকে ফসল তুলে নেওয়া যায় না।", held: "ট্রাক ছাড়লে টাকা জমা রাখা হবে। সেই টাকা হাতে পাওয়ার ধাপ এই ডেমোতে এখনো নেই।",
    joinWith: (kg: string) => `${kg} নিয়ে যোগ দিন`, notYet: "এখন না",
    place: (kg: string) => `ট্রাকে আপনার ${kg}র জায়গা রাখা হয়েছে`, placeMore: (on: string, of: string) => `ট্রাকে এখন ${of}-এর মধ্যে ${on} কেজি। ছাড়লে ক্রেতা ও দাম ‘আমার বিক্রি’ পাতায় দেখা যাবে।`, left: "ট্রাক ভরে রওনা দিয়েছে", leftMore: "ক্রেতা ও দাম এখন চূড়ান্ত।",
    already: "আপনি আগেই এই ট্রাকে যোগ দিয়েছেন", alreadyMore: (kg: string) => `আপনার ${kg} ধরা আছে। নতুন করে কিছু যোগ হয়নি।`, seeSales: "আমার বিক্রিতে দেখুন",
    not: "আপনাকে ট্রাকে যোগ করা যায়নি", why: { far: "ট্রাকটি আপনার এলাকা থেকে ৫ কিমির বেশি দূরে। তবে ক্রেতার কাছে বেচতে পারবেন।", grade: "‘সি’ গ্রেডের ফসল যৌথ ট্রাকে নেওয়া হয় না। তবে ক্রেতার কাছে বেচতে পারবেন।", left: "ট্রাকটি আগেই ছেড়ে গেছে। তবে ক্রেতার কাছে বেচতে পারবেন।", crop: "ট্রাকটি অন্য ফসল নিচ্ছে। তবে ক্রেতার কাছে বেচতে পারবেন।" }, putUpFor: "বিক্রির জন্য দিন",
    pTrader: "ফড়িয়ার দর", pGrower: "আজ খামারে দাম", pWhole: "ঢাকায় পাইকারি দাম", pRetail: "ঢাকায় খুচরা দাম", pMark: "খামার থেকে দোকান পর্যন্ত বেড়েছে", prices: "যেসব দাম মিলিয়ে দেখা হয়েছে", pricesNote: "আজকের জন্য আমাদের আনুমানিক হিসাব, আসল দর নয়।",
    storage: "আপনার কাছের হিমাগার", sName: "হিমাগার", sRent: "ভাড়া", sOpen: "কৃষকের জন্য খালি জায়গা", sBreak: "লাভ হবে, যদি দাম ওঠে",
    weather: "আবহাওয়া ও ঋণ", rain: "আগামী ৭২ ঘণ্টায় বৃষ্টি", score: "ঋণের স্কোর", loan: "যত ঋণ পেতে পারেন", noLoan: "এখনো নেই", full: "পুরো উত্তর", noBuyers: "অন্য ক্রেতাদের দাম আনা গেল না", away: (km: string) => `${km} কিমি দূরে`, gets: (kg: string) => `${kg}র জন্য`, below: "খরচের চেয়ে কম",
  },
};
type Copy = (typeof COPY)["en"];

export const FARMER_TABS = (c: { ask: string; sales: string }) => [{ to: "/os/farmer", label: c.ask }, { to: "/os/farmer/sales", label: c.sales }];
const HOME = "/os/farmer";
const STEPS = ["answer", "how", "compare", "examples", "photo", "join"] as const;

/** "Ask": the microphone, the answer in money, and what a farmer can do with it. */
export default function FarmerAsk({ rest }: { rest: string[] }) {
  const c = useCopy(COPY) as Copy;
  const lang = useAppState((s) => s.lang);
  const seat = useSeat("farmer");
  const { data } = useDesk(api.marketLots);
  const mine = (data ?? []).filter((lot) => lot.farmer_id === seat.id && lot.status === "OPEN");
  const waiting = mine.filter((lot) => offersOn(lot).length > 0)[0];
  const ask = useAsk();
  const result = useAppState((s) => s.lastVoice);
  const consent = useConsent();
  const [words, setWords] = useState("");
  const typing = useRef<HTMLDivElement>(null);
  const step = STEPS.find((s) => s === rest[0]) ?? null;
  const needsAnswer = step === "answer" || step === "how" || step === "compare" || step === "join";
  const nothing = needsAnswer && !result && !ask.busy && !ask.failure;
  // A reloaded answer page has no answer: the question page is the place to start again.
  useEffect(() => { if (nothing) replace(HOME); }, [nothing]);

  const send = (question: Question) => {
    navigate(`${HOME}/answer`);
    void ask.ask(question);
  };
  const mic = useMic(send);
  const change = () => {
    setWords(ask.last && "text" in ask.last ? ask.last.text : result?.transcription.scrubbed_transcript ?? "");
    navigate(HOME);
    window.setTimeout(() => typing.current?.querySelector("textarea")?.focus(), 60);
  };

  return (
    <Shell tabs={FARMER_TABS(c)} current={HOME}>
      <Page title={c.title} bare open={step !== null} looking={!seat.can && seat.name}>
        <Split open={step !== null} list={
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
            {waiting && <div className="lg:hidden"><Group><WaitingRow lot={waiting} c={c} lang={lang} /></Group></div>}
            {consent.asking ? <Consent c={c} onAgree={consent.agree} onDecline={consent.decline} /> : (
              <div className="grid justify-items-center gap-4 rounded-[1.25rem] bg-k-deep px-5 py-7 text-center text-k-on-deep">
                <p aria-hidden={!mic.listening} className="t-h2 m-0 text-balance">{mic.listening ? c.listening : c.title}</p>
                <button type="button" aria-label={c.mic} aria-pressed={mic.listening} disabled={ask.busy} onClick={() => (mic.listening ? mic.toggle() : consent.before(mic.toggle))}
                  className={cn("grid size-24 place-items-center rounded-full transition-transform active:scale-95 disabled:opacity-60 motion-reduce:transition-none", mic.listening ? "border-4 border-k-action bg-k-deep text-k-on-deep" : "bg-k-action text-k-on-action")}>
                  <Mic className="size-9" strokeWidth={1.6} aria-hidden />
                </button>
                <p className="t-small m-0 font-semibold text-pretty">{mic.listening ? c.stop : c.tap}</p>
                {mic.heard && <p lang="bn" className="voice t-voice-md m-0">{mic.heard}</p>}
              </div>
            )}
            {mic.problem && <Note tone="danger" alert title={c.micNo[mic.problem][0]}>{c.micNo[mic.problem][1]}</Note>}
            <div ref={typing}>
              <form className="grid gap-4 rounded-[1.25rem] bg-k-card p-5" onSubmit={(e) => { e.preventDefault(); if (words.trim()) consent.before(() => send({ text: words.trim() })); }}>
                <TextField label={c.type} value={words} onChange={setWords} placeholder={c.example} maxLength={600} long rows={2} />
                <Second icon={ArrowRight} type="submit" disabled={!words.trim() || ask.busy} className="w-full">{c.send}</Second>
              </form>
            </div>
            <Group>
              <Row to={`${HOME}/photo`} icon={Camera} name={c.photo} lines={[c.photoMore]} selected={step === "photo"} />
              <Row to={`${HOME}/examples`} icon={Play} name={c.tryOne} lines={[c.tryMore]} selected={step === "examples"} />
            </Group>
          </div>
        }>
          {step === "photo" ? <PhotoGrade c={c} lang={lang} district={seat.district} farmer={seat.can ? seat.id : undefined} consent={consent} />
            : step === null || step === "examples" || nothing ? <Examples c={c} lang={lang} disabled={ask.busy || ask.wait > 0} onPick={(id) => send({ preset: id })} />
            : ask.busy || ask.failure || !result ? <Trying c={c} lang={lang} ask={ask} onSend={send} />
            : step === "how" ? <HowItWorks c={c} lang={lang} result={result} ms={ask.asked.ms} />
            : step === "compare" ? <OtherBuyers c={c} lang={lang} result={result} />
            : step === "join" ? <JoinTruck key={ask.asked.sessionId} c={c} lang={lang} result={result} farmer={seat.id} can={seat.can} onSale={mine} />
            : <Answer c={c} lang={lang} result={result} ask={ask} mine={mine} onChange={change} onSend={send} can={seat.can} />}
        </Split>
      </Page>
    </Shell>
  );
}

function WaitingRow({ lot, c, lang }: { lot: MarketLot; c: Copy; lang: Lang }) {
  const offers = offersOn(lot);
  return <Row to={`/os/farmer/sales/${lot.lot_id}`} icon={Sprout} name={cropName(lot.crop, lang)} lines={[c.offers(kilos(lot.weight_kg, lang), offers.length)]} value={money(offers[0].price_tk_per_kg, lang)} unit={c.best} />;
}

function Consent({ c, onAgree, onDecline }: { c: Copy; onAgree: () => void; onDecline: () => void }) {
  return (
    <section role="alert" className="grid gap-4 rounded-[1.25rem] bg-k-card p-5">
      <h2 className="t-h3 m-0">{c.before}</h2>
      <Text>{c.consent}</Text>
      <div className="grid gap-2">
        <Main className="w-full" icon={ArrowRight} onClick={onAgree}>{c.agree}</Main>
        <Second icon={X} onClick={onDecline} className="w-full">{c.notNow}</Second>
      </div>
    </section>
  );
}

function Examples({ c, lang, disabled, onPick }: { c: Copy; lang: Lang; disabled: boolean; onPick: (preset: string) => void }) {
  return (
    <Detail back={c.back} backTo={HOME} title={c.examples} sub={c.examplesMore} doodle="plants">
      <div className="max-lg:rounded-[1.25rem] max-lg:bg-k-card max-lg:p-1.5 lg:-mx-3.5">
        <ul className="m-0 grid list-none gap-0.5 p-0">
          {STORY_PRESETS.map((p) => (
            <Row key={p.id} onClick={() => !disabled && onPick(p.id)} icon={Play} name={<span className={lang === "bn" ? "voice font-normal" : undefined}>{lang === "bn" ? p.question : p.english}</span>}
              lines={[p.place.split(", ").map((part) => placeName(part, lang)).join(", ")]} />
          ))}
        </ul>
      </div>
    </Detail>
  );
}

/** Waiting for the answer, and what to do when none came. */
function Trying({ c, lang, ask, onSend }: { c: Copy; lang: Lang; ask: ReturnType<typeof useAsk>; onSend: (question: Question) => void }) {
  const again = () => { if (ask.last) onSend(ask.last); };
  if (ask.busy || !ask.failure) return (
    <Detail back={c.other} backTo={HOME} title={c.working}>
      <Note busy title={c.working}>{c.workingMore} <ElapsedSeconds since={ask.asked.at} lang={lang} /></Note>
    </Detail>
  );
  const { kind, why } = ask.failure;
  return (
    <Detail back={c.other} backTo={HOME} title={kind === "busy" ? c.busy : kind === "silent" ? c.silent : c.refused}>
      <div role="alert"><Text>{kind === "busy" ? c.busyMore(ask.wait) : kind === "silent" ? c.silentMore : why}</Text></div>
      <Actions>
        <Main icon={RotateCw} disabled={ask.wait > 0} onClick={again}>{kind === "busy" ? (ask.wait > 0 ? c.wait(ask.wait) : c.again) : c.retry}</Main>
        {kind !== "busy" && <Second icon={Phone} href="tel:16123">{c.call}</Second>}
      </Actions>
    </Detail>
  );
}

/** What was asked, in the page's language where a translation exists, and what the app made of it. */
function Asked({ c, lang, result, last, onChange }: { c: Copy; lang: Lang; result: VoiceInteractResponse; last: Question | null; onChange: () => void }) {
  const preset = last && "preset" in last ? STORY_PRESETS.find((p) => p.id === last.preset) : undefined;
  const said = preset ? (lang === "bn" ? preset.question : preset.english) : last && "text" in last ? last.text : result.transcription.scrubbed_transcript;
  const { crop, quantity_kg: qty, offered_faria_price_bdt: offer } = result.transcription.entities;
  const amount = qty === null ? null : qty % 40 === 0 ? c.maund(num(qty / 40, lang), kilos(qty, lang)) : kilos(qty, lang);
  return (
    <div className="grid justify-items-start gap-1">
      <p className="t-small m-0 text-k-muted">{c.asked}</p>
      <Quote>“{said}”</Quote>
      {crop && <p className="t-small m-0 text-k-muted">{c.heard([cropName(crop, lang), amount].filter(Boolean).join(", "))}{lang === "bn" ? "।" : "."}{offer !== null && c.trader(aKilo(offer, lang))}</p>}
      <Quiet onClick={onChange}>{c.wrong}</Quiet>
    </div>
  );
}

interface Option { key: string; icon: LucideIcon; name: string; value: number; line: string }

/** The advice in money: one recommendation, then every choice beside it. */
function Answer({ c, lang, result, ask, mine, onChange, onSend, can }: {
  c: Copy; lang: Lang; result: VoiceInteractResponse; ask: ReturnType<typeof useAsk>; mine: MarketLot[]; onChange: () => void; onSend: (question: Question) => void; can: boolean;
}) {
  const [reply, setReply] = useState("");
  const [useful, setUseful] = useState<"yes" | "no" | null>(null);
  const asked = <Asked c={c} lang={lang} result={result} last={ask.last} onChange={onChange} />;
  const plan = result.orchestration?.state;

  if (result.status === "NEEDS_CLARIFICATION") {
    const { crop, quantity_kg: qty } = result.transcription.entities;
    return (
      <Detail back={c.other} backTo={HOME} above={asked} title={crop && qty === null ? c.askBack : c.askBackMore}>
        <form className="contents" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) onSend({ text: reply.trim() }); }}>
          <Box>
            <Text>{lang === "bn" && result.follow_up_question_bn ? result.follow_up_question_bn : crop && qty === null ? c.know(cropWord(crop, lang)) : c.tell}</Text>
            <TextField label={c.reply} value={reply} onChange={setReply} placeholder={c.replyExample} maxLength={300} />
          </Box>
          <Actions><Main icon={ArrowRight} type="submit" disabled={!reply.trim()}>{c.replySend}</Main></Actions>
        </form>
      </Detail>
    );
  }

  if (!plan) {
    const outside = isUnanswered(result) || /not about farming/i.test(result.answer?.reason ?? "");
    const unchecked = result.answer?.verified_from_library === false;
    return (
      <Detail back={c.other} backTo={HOME} above={asked} title={outside ? c.farming : c.advice}>
        {outside ? <Text>{c.farmingMore}</Text> : (
          <>
            {unchecked && <Note tone="warning" title={c.general}>{c.generalMore}</Note>}
            {lang === "en" && <Text>{englishSummary(result)}</Text>}
            <AnswerCard text={result.spoken_response_bn} answer={result.answer} lang={lang} roundTripMs={ask.asked.ms} textClassName="t-voice-md" />
            <Listen label={c.listen} text={lang === "bn" ? result.spoken_response_bn : englishSummary(result)} />
            <Feedback c={c} lang={lang} session={ask.asked.sessionId} value={useful} onPick={setUseful} />
          </>
        )}
        <Actions><Second icon={ArrowRight} to={HOME}>{c.other}</Second></Actions>
      </Detail>
    );
  }

  const { syndicate_bypass_plan: sale, cold_storage_arbitrage_plan: cold, climate_credit_report: climate, quantity_kg: qty, crop } = plan;
  const offer = plan.farmer_offer_tk_per_kg ?? sale?.farmer_offer_tk_per_kg ?? null;
  const breaker = cold?.circuit_breaker;
  const then = cold?.expected_future_price_tk_per_kg ?? null;
  const best = mine.filter((lot) => lot.crop === crop).flatMap(offersOn).sort((a, b) => b.price_tk_per_kg - a.price_tk_per_kg)[0];
  const advice = adviceOf(plan);
  const { pick, gain } = advice;
  const options: Option[] = [];
  if (sale) options.push({ key: "truck", icon: Truck, name: c.oTruck, value: sale.lot_value_b2b_tk, line: c.truckLine(aKilo(sale.b2b_net_tk_per_kg, lang), money(sale.pooled_transport_tk_per_kg, lang)) });
  if (best) options.push({ key: "best", icon: Scale, name: c.oBest, value: best.price_tk_per_kg * qty, line: c.bestLine(whoName(best.buyer_name, lang), aKilo(best.price_tk_per_kg, lang)) });
  if (offer !== null) options.push({ key: "trader", icon: ShoppingBasket, name: c.oTrader, value: offer * qty, line: breaker && offer < breaker.production_cost_floor_bdt ? c.traderLow(aKilo(offer, lang), money(breaker.production_cost_floor_bdt, lang)) : aKilo(offer, lang) });
  if (cold && breaker && then !== null) options.push({ key: "store", icon: Snowflake, name: c.oStore(num(cold.horizon_days, lang)), value: breaker.storage_branch_value_bdt, line: c.storeLine(aKilo(then, lang), money(then - breaker.storage_branch_value_bdt / qty, lang)) });
  options.sort((a, b) => Number(b.key === pick) - Number(a.key === pick));
  const top = Math.max(1, ...options.map((o) => o.value));
  const flood = climate?.flood_applicable && climate.flood_breach_probability_pct !== null ? climate : null;
  const river = riverLine(climate?.river, lang);
  const truck = pick === "truck" && sale?.pool ? sale.pool : null;

  return (
    <Detail back={c.other} backTo={HOME} above={asked} title={c.advice} flat>
      <section className="grid justify-items-start gap-3 rounded-[1.25rem] bg-k-success-bg p-5">
        <div className="flex w-full items-center justify-between gap-3"><p className="t-small m-0 font-semibold">{c.advice}</p><Tag>{c.estimate}</Tag></div>
        <p className="t-h2 m-0 text-balance">{adviceLine(advice, crop, lang)}</p>
        {advice.value !== null && <p className="t-num m-0 tabular-nums">{money(Math.round(advice.value), lang)}</p>}
        <Text>{c.forYour(kilos(qty, lang))}{gain > 0 ? c.more(money(gain, lang)) : gain < 0 ? c.less(money(-gain, lang)) : ""}</Text>
        {pick === "store" && <Text>{c.storeHow}</Text>}
        {pick === "truck" && !sale?.pool && <Text>{c.noPool}</Text>}
        <Listen label={c.listen} text={lang === "bn" ? result.spoken_response_bn : englishSummary(result)} />
      </section>
      {flood && (
        <Note tone={flood.flood_alert_level === "GREEN" ? "plain" : "warning"} title={c.flood(percent(flood.flood_breach_probability_pct ?? 0, lang))}>
          <span>{flood.flood_alert_level === "GREEN" ? c.floodCalm : c.floodSoon}{river ? ` ${river}` : ""}</span>
        </Note>
      )}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <h3 className="t-h3 m-0">{c.choices}</h3>
        {options.map((o, i) => (
          <div key={o.key} className="grid gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="t-small flex min-w-0 items-center gap-2.5 font-semibold"><o.icon className="size-5 shrink-0" aria-hidden />{o.name}</span>
              <span className={cn("shrink-0 tabular-nums", i === 0 ? "t-h2" : "t-h3")}>{money(Math.round(o.value), lang)}</span>
            </div>
            <Bar pct={(o.value / top) * 100} color={i === 0 ? "bg-k-good" : "bg-k-neutral"} />
            <p className="t-small m-0 text-k-muted">{o.line}</p>
          </div>
        ))}
      </section>
      <ul className="m-0 grid list-none gap-0.5 p-0 max-lg:rounded-[1.25rem] max-lg:bg-k-card max-lg:p-1.5">
        <Row to={`${HOME}/how`} icon={FileCheck2} name={c.how} lines={[c.howMore]} />
        <Row to={`${HOME}/compare`} icon={Scale} name={c.compare} lines={[c.compareMore]} />
      </ul>
      <Feedback c={c} lang={lang} session={ask.asked.sessionId} value={useful} onPick={setUseful} />
      <Actions>
        {truck ? <Main icon={ArrowRight} onClick={() => navigate(`${HOME}/join`)}>{c.join}</Main> : can && <Main icon={ArrowRight} onClick={() => navigate("/os/farmer/sales/new")}>{c.self}</Main>}
        {truck && can && <Second icon={ArrowRight} to="/os/farmer/sales/new">{c.self}</Second>}
      </Actions>
    </Detail>
  );
}

function Feedback({ c, lang, session, value, onPick }: { c: Copy; lang: Lang; session: string; value: "yes" | "no" | null; onPick: (value: "yes" | "no" | null) => void }) {
  const send = (next: "yes" | "no") => {
    if (value) return;
    onPick(next);
    api.sendFeedback({ useful: next === "yes", session_id: session || undefined, lang, context: "farmer_decision" }).catch(() => onPick(null));
  };
  return (
    <div className="grid gap-2">
      <Chips label={c.useful} value={value} onChange={send} options={[{ value: "yes", label: c.yes }, { value: "no", label: c.no }]} />
      <p role="status" className="t-small m-0 text-k-muted empty:hidden">{value ? c.thanks : ""}</p>
    </div>
  );
}

/** The figures behind the advice, and the whole reply as the farmer hears it. */
function HowItWorks({ c, lang, result, ms }: { c: Copy; lang: Lang; result: VoiceInteractResponse; ms: number | null }) {
  const plan = result.orchestration?.state;
  const sale = plan?.syndicate_bypass_plan, cold = plan?.cold_storage_arbitrage_plan, climate = plan?.climate_credit_report;
  return (
    <Detail back={c.back} backTo={`${HOME}/answer`} step title={c.how}>
      {sale && (
        <Box title={c.prices}>
          <Facts rows={[
            sale.farmer_offer_tk_per_kg !== null && sale.farmer_offer_tk_per_kg !== undefined && [c.pTrader, aKilo(sale.farmer_offer_tk_per_kg, lang)],
            [c.pGrower, aKilo(sale.dam_grower_tk_per_kg, lang)], [c.pWhole, aKilo(sale.dam_wholesale_tk_per_kg, lang)], [c.pRetail, aKilo(sale.dam_retail_tk_per_kg, lang)],
            [c.pMark, percent(sale.markup_pct, lang)],
          ]} />
          <Text small>{c.pricesNote}</Text>
        </Box>
      )}
      {cold?.facility && cold.circuit_breaker && (
        <Box title={c.storage}>
          <Facts rows={[[c.sName, cold.facility.name], [c.sRent, aKilo(cold.facility.tariff_tk_per_kg, lang)], [c.sOpen, `${num(cold.facility.open_smallholder_quota_mt, lang)} ${lang === "bn" ? "টন" : "t"}`],
            [c.sBreak, aKilo(cold.circuit_breaker.break_even_future_price_bdt, lang)]]} />
        </Box>
      )}
      {climate && (
        <Box title={c.weather}>
          <Facts rows={[[c.rain, `${num(climate.rain_next_72h_mm, lang)} ${lang === "bn" ? "মিমি" : "mm"}`], [c.score, num(climate.credit_score, lang)], [c.loan, climate.loan_eligible ? money(climate.loan_amount_tk, lang) : c.noLoan]]} />
        </Box>
      )}
      <Box title={c.full}>
        {lang === "en" && <Text>{englishSummary(result)}</Text>}
        <AnswerCard text={result.spoken_response_bn} answer={result.answer} lang={lang} roundTripMs={ms} textClassName="t-voice-md" />
      </Box>
    </Detail>
  );
}

/** What the model expects other buyers to pay: a comparison, never an offer to accept. */
function OtherBuyers({ c, lang, result }: { c: Copy; lang: Lang; result: VoiceInteractResponse }) {
  const plan = result.orchestration?.state;
  const [bids, setBids] = useState<Awaited<ReturnType<typeof api.marketBids>>["bids"] | null | "failed">(null);
  const crop = plan?.crop, district = plan?.district, qty = plan?.quantity_kg, grade = plan?.optical_grade_cert?.market_grade ?? "B";
  useEffect(() => {
    if (!crop || !district || !qty) return;
    let gone = false;
    api.marketBids(crop, district, qty, grade as "A" | "B" | "C").then((board) => !gone && setBids(board.bids), () => !gone && setBids("failed"));
    return () => { gone = true; };
  }, [crop, district, qty, grade]);
  return (
    <Detail back={c.back} backTo={`${HOME}/answer`} step title={c.compare} sub={c.compareMore} tag={<Tag>{c.estimate}</Tag>}>
      {bids === null ? <Note busy title={c.working} /> : bids === "failed" ? <Note tone="danger" alert title={c.noBuyers} /> : (
        <Box>
          <ul className="m-0 list-none p-0">
            {bids.map((b) => (
              <li key={b.bid_id} className="flex items-start justify-between gap-4 border-t border-k-line py-3 first:border-t-0 first:pt-0">
                <span className="min-w-0"><span className="t-body block font-semibold">{whoName(b.hub_name, lang)}</span>
                  <span className="t-small block text-k-muted">{c.away(num(b.road_distance_km, lang))}{b.below_cost_floor ? `. ${c.below}` : ""}</span></span>
                <span className="shrink-0 text-right"><span className="t-body block font-semibold tabular-nums">{aKilo(b.net_payout_tk_per_kg, lang)}</span>
                  <span className="t-small block text-k-muted tabular-nums">{money(Math.round(b.net_payout_total_tk), lang)}</span></span>
              </li>
            ))}
          </ul>
        </Box>
      )}
    </Detail>
  );
}

/** The last look before a crop goes on the shared truck: there is no way back from it in the app. */
function JoinTruck({ c, lang, result, farmer, can, onSale }: { c: Copy; lang: Lang; result: VoiceInteractResponse; farmer: string; can: boolean; onSale: MarketLot[] }) {
  const plan = result.orchestration?.state;
  const sale = plan?.syndicate_bypass_plan;
  const pool = useAppState((s) => s.pools.find((p) => p.pool_id === sale?.pool?.pool_id));
  const [joined, setJoined] = useState<JoinPoolResult | null>(null);
  const act = useAct();
  if (!plan || !sale?.pool) return <Examples c={c} lang={lang} disabled onPick={() => undefined} />;
  const qty = kilos(plan.quantity_kg, lang);
  const on = num(pool?.loaded_kg ?? sale.pool.current_kg, lang), of = num(pool?.capacity_kg ?? sale.pool.capacity_kg, lang);
  const already = pool?.lots.find((lot) => lot.farmer_id === farmer);
  const same = onSale.find((lot) => lot.crop === plan.crop);
  const crop = `${cropName(plan.crop, lang)}, ${qty}`;
  const from = pool ? `${placeName(pool.union, lang)}, ${placeName(pool.upazila, lang)}` : placeName(sale.pool.upazila, lang);
  const join = () => act.run("join", () => api.joinPool({ cluster_id: pool?.pool_id ?? "", farmer_id: farmer, crop: plan.crop, weight_kg: plan.quantity_kg, grade: `Grade-${plan.optical_grade_cert?.market_grade ?? "B"}` }), (done) => {
    setJoined(done);
    setState((s) => ({ pools: s.pools.map((p) => (p.pool_id === done.pool.pool_id ? done.pool : p)), focusPoolId: done.pool.pool_id, reservationPulse: s.reservationPulse + 1 }));
    void refreshPools();
  });

  if (joined?.accepted && !joined.idempotent_replay) {
    const gone = joined.pool.status === "DISPATCHED";
    return (
      <Detail done title={gone ? c.left : c.place(kilos(joined.accepted_kg, lang))}>
        <Text>{gone ? c.leftMore : c.placeMore(num(joined.pool.loaded_kg, lang), num(joined.pool.capacity_kg, lang))}</Text>
        <Actions><Main icon={ArrowRight} onClick={() => navigate("/os/farmer/sales")}>{c.seeSales}</Main></Actions>
      </Detail>
    );
  }
  if (already && !act.busy) return (
    <Detail back={c.back} backTo={`${HOME}/answer`} step title={c.already}>
      <Text>{c.alreadyMore(kilos(already.weight_kg, lang))}</Text>
      <Actions><Main icon={ArrowRight} onClick={() => navigate(`/os/farmer/sales/${pool?.pool_id}`)}>{c.seeSales}</Main></Actions>
    </Detail>
  );
  if (joined) return (
    <Detail back={c.back} backTo={`${HOME}/answer`} step title={c.joinQ}>
      <Note tone="danger" alert title={c.not}>{c.why[turnedDown(joined.message)]}</Note>
      <Actions><Main icon={ArrowRight} onClick={() => navigate("/os/farmer/sales/new")}>{c.putUpFor}</Main></Actions>
    </Detail>
  );
  const buyer = whoName(sale.best_hub_name, lang);
  const total = money(Math.round(sale.lot_value_b2b_tk), lang);
  return (
    <Detail back={c.back} backTo={`${HOME}/answer`} step title={c.joinQ}>
      <Listen label={c.listenPage} text={`${c.joinQ} ${c.youGet} ${total}. ${c.yourCrop}: ${crop}. ${c.from}: ${from}. ${c.buyer}: ${buyer}. ${c.leaves}: ${c.when}. ${c.fine} ${c.held}`} />
      <Box>
        <Amount label={c.youGet} value={total} />
        <Facts rows={[[c.yourCrop, crop], [c.from, from], [c.now, c.nowLine(on, of, pool?.smallholders ?? sale.pool.neighbor_farmers)], [c.buyer, buyer], [c.leaves, c.when]]} />
      </Box>
      {same && <Note tone="warning" title={c.same(cropWord(plan.crop, lang))}>{c.sameMore}<Second icon={ArrowRight} to={`/os/farmer/sales/${same.lot_id}`}>{c.see}</Second></Note>}
      <Text>{c.fine}</Text>
      <Text>{c.held}</Text>
      <ProblemNote problem={act.problem} />
      <Actions>
        {can && <Main icon={ArrowRight} busy={act.busy === "join"} disabled={!pool} onClick={() => void join()}>{c.joinWith(qty)}</Main>}
        <NotYet to={`${HOME}/answer`}>{c.notYet}</NotYet>
      </Actions>
    </Detail>
  );
}

type PhotoCrop = Extract<GradeableCrop, Crop>;
const PHOTO_CROPS: PhotoCrop[] = ["Cardinal Potato", "Diamant Potato", "Green Chili", "Brinjal"];

/** A grade from a photo: choose the crop, take the picture, read what it shows. */
function PhotoGrade({ c, lang, district, farmer, consent }: { c: Copy; lang: Lang; district: string; farmer?: string; consent: ReturnType<typeof useConsent> }) {
  const [crop, setCrop] = useState<PhotoCrop>("Cardinal Potato");
  const [width, setWidth] = useState("0");
  const [camera, setCamera] = useState(false);
  const [shown, setShown] = useState<{ result: GradeCropResult; photo: string | null } | null>(null);
  const act = useAct();
  const gallery = useRef<HTMLInputElement>(null);
  const phone = useRef<HTMLInputElement>(null);
  const url = shown?.photo;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const grade = (file: Blob) => act.run("photo", async () => {
    // Upright and at most 1600 px as JPEG; a format this browser cannot draw (HEIC on Chrome) goes as it is.
    const small = await downscalePhoto(file).catch(() => file);
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(small);
    });
    return { result: await api.gradePhoto(crop, text, district, Number(width)), photo: URL.createObjectURL(small) };
  }, (next) => {
    setShown(next);
    setState({ lastGrade: next.result });   // a question asked next uses this grade
  });
  const sample = () => act.run("sample", () => api.gradeCrop("Cardinal Potato", "high_grade_harvest", district, farmer), ({ data }) => setShown({ result: data, photo: null }));
  const take = () => consent.before(() => (isPhone() ? phone.current?.click() : setCamera(true)));
  const file = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (picked) void grade(picked);
  };
  const inputs = (
    <>
      <input ref={gallery} type="file" accept="image/*" className="hidden" aria-label={c.gallery} onChange={file} />
      <input ref={phone} type="file" accept="image/*" capture="environment" className="hidden" aria-label={c.take} onChange={file} />
      <CameraDialog open={camera} onClose={() => setCamera(false)} onCapture={(shot) => { setCamera(false); void grade(shot); }}
        onGallery={() => { setCamera(false); gallery.current?.click(); }} onPhoneCamera={() => { setCamera(false); phone.current?.click(); }} />
      {consent.asking && <div className="lg:hidden"><Consent c={c} onAgree={consent.agree} onDecline={consent.decline} /></div>}
    </>
  );

  if (shown && !act.busy) {
    const { result, photo } = shown;
    const m = result.metrics;
    const [fw, fh] = result.frame_size;
    const word = cropWord(result.crop as Crop, lang), letter = gradeName(result.grade_letter, lang);
    const lower = lang === "en" ? letter.toLowerCase().replace(/ ([abc])$/, (_, x: string) => ` ${x.toUpperCase()}`) : letter;
    const title = photo ? c.looks(word, lower) : c.sampleTitle;
    const limit = m.mechanical_bruising_pct <= 3 ? c.within : percent(m.mechanical_bruising_pct, lang, 1);
    return (
      <Detail back={c.back} onBack={() => setShown(null)} step title={title} sub={photo ? undefined : c.sampleMore}>
        {inputs}
        {photo && <Listen label={c.listenPage} text={`${title}. ${c.size}: ${percent(m.size_uniformity_pct, lang, 1)}. ${c.bruise}: ${limit}. ${c.rot}: ${percent(m.rot_blight_risk_pct, lang, 1)}.`} />}
        <div className="relative overflow-hidden rounded-[1.25rem] bg-k-track">
          <img src={photo ?? "/photos/potato-grading.webp"} alt={photo ? c.alt : ""} className={cn("block w-full", !photo && "aspect-16/9 object-cover")} />
          {photo && result.bounding_boxes.map((b, i) => (
            <span key={i} aria-hidden className="absolute rounded-md border-2 border-k-action" style={{ left: `${(b.box[0] / fw) * 100}%`, top: `${(b.box[1] / fh) * 100}%`, width: `${(b.box[2] / fw) * 100}%`, height: `${(b.box[3] / fh) * 100}%` }} />
          ))}
        </div>
        <Box title={c.shows} aside={<Tag>{photo ? c.estimate : c.sampleTag}</Tag>}>
          <Facts rows={[[c.size, percent(m.size_uniformity_pct, lang, 1)], [c.bruise, limit], [c.rot, percent(m.rot_blight_risk_pct, lang, 1)], [c.moisture, c.assumed]]} />
        </Box>
        {photo && result.warnings.map((w) => <Note key={w} tone="warning" title={<span lang="en">{w}</span>} />)}
        {photo && result.price_premium_pct > 0 && <Text>{c.earn(letter, percent(result.price_premium_pct, lang), word)}</Text>}
        <Actions>
          {photo ? <><Main icon={ArrowRight} onClick={() => navigate("/os/farmer/sales/new")}>{c.putUp}</Main><Second icon={Camera} onClick={take}>{c.another}</Second></>
            : <Main icon={Camera} onClick={() => { setShown(null); take(); }}>{c.yours}</Main>}
        </Actions>
      </Detail>
    );
  }
  return (
    <Detail back={c.back} backTo={HOME} title={c.photoTitle} sub={c.photoHow}>
      {inputs}
      <Box>
        <Chips label={c.cropQ} value={crop} onChange={setCrop} options={PHOTO_CROPS.map((x) => ({ value: x, label: cropName(x, lang) }))} />
        <div className="grid gap-2">
          <SelectField label={c.width} value={width} onChange={setWidth} options={(Object.keys(c.widths) as (keyof Copy["widths"])[]).map((mm) => ({ value: mm, label: c.widths[mm] })).sort((a, b) => Number(a.value) - Number(b.value))} />
          <Text small>{c.widthMore}</Text>
        </div>
      </Box>
      {act.busy && <Note busy title={c.grading}>{c.gradingMore}</Note>}
      {act.problem && <Note tone="danger" alert title={c.noGrade}>{act.problem.kind === "unknown" ? c.silentMore : c.photoHow}</Note>}
      <Quiet onClick={() => void sample()}>{c.sample}</Quiet>
      <Actions>
        <Main icon={Camera} busy={act.busy === "photo"} onClick={take}>{c.take}</Main>
        <Second icon={Images} disabled={act.busy !== null} onClick={() => consent.before(() => gallery.current?.click())}>{c.gallery}</Second>
      </Actions>
    </Detail>
  );
}

