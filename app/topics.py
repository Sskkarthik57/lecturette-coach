"""Lecturette topic bank, grouped by category."""
import json
import random
from pathlib import Path

TOPICS = {
    "Defence & Security": [
        "Role of the Indian Air Force in nation building",
        "Drones in modern warfare",
        "Women in combat roles",
        "Agnipath scheme: opportunities and challenges",
        "Self-reliance in defence manufacturing",
        "Cyber warfare: the invisible battlefield",
        "Space as the fourth dimension of warfare",
        "Jointness and theatre commands in the armed forces",
        "Border infrastructure and national security",
        "Role of the armed forces in disaster relief",
        "Terrorism: causes and solutions",
        "Leadership lessons from the battlefield",
        "Indigenous fighter aircraft programme",
        "Maritime security in the Indian Ocean",
        "Military diplomacy",
        "Information warfare and fake news",
        "The soldier as a citizen",
        "Air power in the 21st century",
        "Hypersonic weapons",
        "Should military training be compulsory for youth?",
        "Internal security challenges of India",
        "Peacekeeping missions and India",
    ],
    "National & Current Affairs": [
        "One Nation, One Election",
        "Digital India",
        "Make in India",
        "India's demographic dividend",
        "Startup culture in India",
        "Smart cities",
        "Federalism in India",
        "Role of media in a democracy",
        "Judicial activism",
        "Reservation policy: need for review?",
        "Swachh Bharat Abhiyan",
        "Uniform Civil Code",
        "Electoral reforms",
        "India as a global manufacturing hub",
        "Urbanisation and its challenges",
        "Role of youth in nation building",
        "Corruption: the biggest hurdle to development",
        "India at 100: vision 2047",
        "Good governance",
        "Unity in diversity",
    ],
    "Social Issues": [
        "Women empowerment",
        "Social media: boon or bane",
        "Dowry system",
        "Mental health awareness",
        "Drug abuse among youth",
        "Child labour",
        "Gender equality",
        "Old age homes: a sign of changing values?",
        "Rural-urban divide",
        "Road safety",
        "Poverty and hunger",
        "Brain drain",
        "Caste system in modern India",
        "Population explosion",
        "Female foeticide",
        "Communal harmony",
        "Joint family vs nuclear family",
        "Online gaming addiction",
        "Volunteerism and social service",
        "Rights of the differently abled",
    ],
    "Science & Technology": [
        "Artificial intelligence: friend or foe",
        "ISRO's achievements",
        "Chandrayaan and India's space ambitions",
        "Electric vehicles",
        "5G and the connected world",
        "Quantum computing",
        "Biotechnology in agriculture",
        "Robotics and the future of jobs",
        "Data privacy",
        "Semiconductors and India",
        "Blockchain technology",
        "Nuclear energy: safe or risky",
        "Internet of Things",
        "Technology in healthcare",
        "Space tourism",
        "Science and superstition",
        "Deepfakes and the truth",
        "Green hydrogen",
        "Digital payments revolution (UPI)",
        "Is technology making us lazy?",
    ],
    "Economy & Development": [
        "India as a five trillion dollar economy",
        "Unemployment in India",
        "GST: a game changer?",
        "Agriculture: backbone of the economy",
        "Inflation and the common man",
        "Foreign direct investment",
        "Gig economy",
        "Financial inclusion",
        "Tourism as an engine of growth",
        "MSMEs and economic growth",
        "Infrastructure development",
        "Cashless economy",
        "Skill India",
        "Privatisation of public sector units",
        "Rural development",
        "Cryptocurrency",
        "Farmers' welfare",
        "Black money",
        "Exports and the trade deficit",
        "Freebies vs welfare schemes",
    ],
    "Environment": [
        "Climate change",
        "Global warming and the Himalayas",
        "Plastic pollution",
        "Water scarcity",
        "Renewable energy",
        "Air pollution in cities",
        "Deforestation",
        "Wildlife conservation",
        "Sustainable development",
        "Waste management",
        "Disaster management",
        "Electric mobility and the environment",
        "Rainwater harvesting",
        "Melting glaciers",
        "Organic farming",
        "Carbon footprint",
        "Ocean pollution",
        "Urban flooding",
        "Environment vs development",
        "Save soil",
    ],
    "International Relations": [
        "India's role in the United Nations",
        "India and its neighbours",
        "India-China relations",
        "India-USA relations",
        "Quad and the Indo-Pacific",
        "BRICS in a changing world",
        "Globalisation: blessing or curse",
        "India's G20 presidency",
        "Soft power of India",
        "Russia-Ukraine conflict and its impact",
        "The Middle East crisis",
        "Should India get a permanent seat in the UN Security Council?",
        "Indian diaspora",
        "Neighbourhood first policy",
        "Act East policy",
        "Energy security",
        "Global terrorism",
        "Nuclear disarmament",
        "Climate diplomacy",
        "Multipolar world order",
    ],
    "Sports, Culture & Personalities": [
        "Sports in India: beyond cricket",
        "Khelo India",
        "Olympics and India",
        "Role of sports in character building",
        "Yoga: India's gift to the world",
        "Indian classical arts",
        "Cinema and society",
        "My role model",
        "A leader I admire",
        "APJ Abdul Kalam: the missile man",
        "Swami Vivekananda and the youth",
        "Sardar Patel: the iron man of India",
        "Netaji Subhas Chandra Bose",
        "Field Marshal Sam Manekshaw",
        "Marshal of the Air Force Arjan Singh",
        "Indian festivals and unity",
        "Preserving Indian languages",
        "Western culture and Indian youth",
        "Fitness culture among youth",
        "E-sports: a real sport?",
    ],
    "Abstract & Philosophical": [
        "Silence",
        "Time",
        "Courage",
        "Failure is the stepping stone to success",
        "Discipline",
        "Honesty is the best policy",
        "The pen is mightier than the sword",
        "Change is the only constant",
        "Leadership",
        "Patience",
        "Hard work vs smart work",
        "Dreams",
        "Fear",
        "Responsibility",
        "Integrity",
        "Teamwork",
        "Happiness",
        "Destiny vs free will",
        "Attitude is everything",
        "The colour blue",
        "Mirror",
        "Bridges",
        "A journey of a thousand miles begins with a single step",
        "Knowledge is power",
    ],
    "Education & Youth": [
        "National Education Policy",
        "Online education",
        "Coaching culture in India",
        "Value-based education",
        "Exam stress among students",
        "Vocational training",
        "Role of teachers in society",
        "Should sports be compulsory in schools?",
        "Youth and politics",
        "Career choice: passion or salary",
        "Reading habits in the digital age",
        "Study abroad trend",
        "Importance of the NCC",
        "English vs mother tongue as the medium of instruction",
        "Discipline among students",
        "Ragging",
        "Internships and practical learning",
        "Entrepreneurship among youth",
        "Peer pressure",
        "Youth: the torch bearers of change",
    ],
}

RAPID_EXTRA = [
    "Monsoon", "Mobile phones", "My hometown", "Friendship", "Books", "Rain", "Tea",
    "Morning walks", "Traffic", "Mountains", "Uniform", "Flags", "Kites", "Clocks",
]


# ---- Topics researched from SSB preparation sources (see ssb_topics.json for URLs) ----
# Sources from the same publisher (or copied from each other) count as one independent group.
_GROUPS = {0: "ssbcrack", 1: "ssbcrack", 2: "ssbcrack", 3: "ssbcrack", 4: "ssbcrack", 5: "ssbcrack",
           6: "militarychoice", 7: "militarychoice", 8: "defenceguru", 9: "defenceguru", 10: "defenceguru"}
FREQUENT = {}   # topic -> number of independent source groups listing it
SOURCES = []


def _load_ssb():
    path = Path(__file__).with_name("ssb_topics.json")
    if not path.exists():
        return
    data = json.loads(path.read_text(encoding="utf-8"))
    SOURCES.extend(data.get("sources", []))
    existing = {t.lower() for ts in TOPICS.values() for t in ts}
    for item in data.get("topics", []):
        topic, cat = item["topic"], item["category"]
        groups = {_GROUPS.get(i, f"src{i}") for i in item.get("sources", [])}
        if item.get("frequent"):
            FREQUENT[topic] = len(groups)
        if topic.lower() not in existing:
            TOPICS.setdefault(cat, []).append(topic)
            existing.add(topic.lower())


_load_ssb()
_CAT_OF = {t.lower(): c for c, ts in TOPICS.items() for t in ts}


def categories():
    return list(TOPICS.keys())


_FREQ_LOWER = {}


def _info(cat, topic):
    if not _FREQ_LOWER:
        _FREQ_LOWER.update({t.lower(): n for t, n in FREQUENT.items()})
    d = {"category": cat, "topic": topic}
    n = _FREQ_LOWER.get(topic.lower())
    if n:
        d["frequent"] = True
        d["source_groups"] = n
    return d


def all_topics():
    """Every lecturette topic with its category and 'most asked' info (for the Topic Library)."""
    return [_info(c, t) for c, ts in TOPICS.items() for t in ts]


def random_topic(category=None, exclude=None, rapid=False):
    exclude = set(exclude or [])
    if category == "__frequent__" and FREQUENT:
        pool = [t for t in FREQUENT if t not in exclude] or list(FREQUENT)
        # topics listed by more independent sources come up more often
        topic = random.choices(pool, weights=[FREQUENT[t] ** 1.5 for t in pool])[0]
        return _info(_CAT_OF.get(topic.lower(), "Most asked"), topic)
    if category and category in TOPICS:
        pool = [(category, t) for t in TOPICS[category]]
    else:
        pool = [(c, t) for c, ts in TOPICS.items() for t in ts]
        if rapid:
            pool += [("Quick", t) for t in RAPID_EXTRA]
    fresh = [p for p in pool if p[1] not in exclude]
    cat, topic = random.choice(fresh or pool)
    return _info(cat, topic)
