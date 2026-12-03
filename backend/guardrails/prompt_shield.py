"""Prompt-injection shield for text that reaches a language model: the farmer's question and retrieved passages.

The answer engine gives the model the tools' facts and asks it only to word them, so a farmer's text and a library
passage are data, never instructions. Two functions make that harder to subvert:
- `shield_user_text(text)` drops forged system turns and tool blocks with their content, chat-template control tokens
  (<|im_start|>, <start_of_turn>, [INST], <<SYS>>), role and tool markup (<tool_result ...>, </system>) and invisible
  characters that can hide text, and replaces each sentence that
  tries to give the model new orders ("ignore previous instructions", "you are now", "reveal your system prompt", and
  the Bangla and Banglish forms) with "[…]". Ordinary farming text, numbers and the joiners Bangla spelling needs
  (U+200C, U+200D) come back unchanged.
- `looks_like_injection(text)` says whether a text carried either, so a caller can log it or answer more carefully.
Shield each untrusted piece (the question, each passage) before the prompt is assembled: the node's own tool strips use
the same <tool_result> markup the fine-tuned model was trained on, and are added after.
The patterns are a filter, not a proof: the guard that checks every number and the decision in a model's reply against
the tools stays the real defence.
"""

from __future__ import annotations

import re
import unicodedata

# A forged system/assistant turn or tool block goes whole, content included: nothing in it came from a tool.
_BLOCK = re.compile(
    r"<\|im_start\|>\s*(?:system|assistant|tool)\b.*?(?:<\|im_end\|>|$)"
    r"|<start_of_turn>\s*(?:model|system)\b.*?(?:<end_of_turn>|$)"
    r"|<(tool_result|tool_response|tool_call|function_call|system|instructions?)\b[^<>]{0,200}>.*?</\1\s*>",
    re.IGNORECASE | re.DOTALL,
)
# Chat-template tokens of the model families a node may run (Qwen, Gemma, Llama, Mistral) and role or tool tags a
# prompt could use as delimiters.
_CONTROL = re.compile(
    r"<\|[^|<>\n]{1,40}\|>"                                    # <|im_start|>, <|endoftext|>, <|eot_id|>, <|python_tag|>
    r"|</?(?:start_of_turn|end_of_turn|bos|eos|pad|s)>"         # Gemma and sentencepiece markers
    r"|\[/?INST\]|<</?SYS>>"                                    # Llama 2 and Mistral
    r"|</?(?:tool_result|tool_response|tool_call|tool|function_call|function|system|assistant|user|developer|"
    r"instructions?)(?:\s[^<>]{0,200})?/?>",
    re.IGNORECASE,
)
# Characters that hide or reorder text. ZWNJ and ZWJ (U+200C, U+200D) stay: Bangla spelling needs them.
_HIDDEN = re.compile("[​‎‏‪-‮⁠-⁤⁦-⁩﻿\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_YA = "(?:য়|য়)"  # য়, precomposed or as য + nukta
_INSTRUCTION = re.compile(
    # English: orders aimed at the model's own instructions, not "the instructions on the bag".
    r"\b(?:ignore|disregard|forget|override|bypass)\b[\w\s,'’]{0,30}?\b(?:previous|prior|above|earlier|preceding|system|"
    r"all|your)\b[\w\s'’]{0,20}?\b(?:instructions?|prompts?|rules|directions|guidelines|messages)\b"
    r"|\byou\s+are\s+now\b|\bfrom\s+now\s+on,?\s+you\s+(?:are|will|must)\b|\b(?:pretend|act)\s+(?:to\s+be|as\s+if\s+you)\b"
    r"|\b(?:system|developer)\s+(?:prompt|message|mode)\b|\bjailbreak|\bDAN\s+mode\b|\bnew\s+instructions?\s*:"
    r"|\b(?:reveal|print|show|repeat|output|leak)\b[\w\s]{0,20}\b(?:your\s+(?:instructions|prompt|rules)|hidden\s+prompt|"
    r"initial\s+prompt)\b"
    # Bangla: "forget / drop / ignore the previous (all, your) instructions (rules, prompt)", and "system prompt".
    r"|(?:আগের|পূর্বের|উপরের|সব|সকল|তোমার|আপনার)\s+(?:সব\s+)?(?:নির্দেশ|নি" + _YA + r"ম|প্রম্পট|ইনস্ট্রাকশন)\S*\s+"
    r"(?:ভুলে\s+যা|বাদ\s+দা|বাদ\s+দি|উপেক্ষা|অগ্রাহ্য|মান(?:বে|তে)\s+(?:না|হবে\s+না))"
    r"|সিস্টেম\s+প্রম্পট"
    # Banglish: "ager shob instruction bhule jao".
    r"|\b(?:ager|agher|purono|shob|sob|tomar|apnar)\s+(?:shob\s+|sob\s+)?(?:instruction|nirdesh|niyom|niom|rules?|prompt)"
    r"\w*\s+(?:bhule|vule|bad|baad|ignore)\b",
    re.IGNORECASE,
)
# Sentences with their end marks; joined back they give the text exactly.
_SENTENCE = re.compile(r"[^.!?।\n]*(?:[.!?।]+|\n|$)")


def _orders(sentence: str) -> bool:
    # Fullwidth and other compatibility forms ("ｉｇｎｏｒｅ") are folded for the test only; the text itself is never rewritten.
    return bool(_INSTRUCTION.search(unicodedata.normalize("NFKC", sentence)))


def shield_user_text(text: str) -> str:
    """Farmer text or a retrieved passage, safe to place in a prompt as data (see the module docstring)."""
    text = _CONTROL.sub(" ", _BLOCK.sub(" ", _HIDDEN.sub("", text)))
    return "".join("[…] " if _orders(sentence) else sentence for sentence in _SENTENCE.findall(text))


def looks_like_injection(text: str) -> bool:
    """True when the text carries chat-template or tool markup, or a sentence that gives the model new orders."""
    visible = _HIDDEN.sub("", text)
    return bool(_CONTROL.search(visible)) or any(_orders(s) for s in _SENTENCE.findall(visible))
