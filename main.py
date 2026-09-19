from flask import Flask, render_template, abort

app = Flask(__name__)

# Simple in-memory "course" content for the educational finance site
# Organized into categories, Investopedia-style
TOPICS = {
    "budgeting": {
        "title": "Budgeting Basics",
        "icon": "🧾",
        "category": "Personal Finance",
        "summary": "Learn how to track income and expenses to take control of your money.",
        "content": [
            "A budget is simply a plan for how you'll spend and save your money each month.",
            "The 50/30/20 rule is a popular starting point: 50% of income goes to needs, "
            "30% to wants, and 20% to savings or debt repayment.",
            "Tracking every expense, even small ones, helps you spot patterns and cut waste.",
        ],
    },
    "saving": {
        "title": "Saving & Emergency Funds",
        "icon": "🐷",
        "category": "Personal Finance",
        "summary": "Why saving matters and how much to set aside for the unexpected.",
        "content": [
            "An emergency fund is money set aside to cover unexpected costs like car repairs "
            "or medical bills, so you don't need to rely on credit.",
            "A common target is 3-6 months of essential living expenses.",
            "Automating transfers to a savings account each payday makes saving consistent "
            "without relying on willpower.",
        ],
    },
    "stocks": {
        "title": "How Stocks Work",
        "icon": "📈",
        "category": "Investing",
        "summary": "The basics of owning a piece of a company.",
        "content": [
            "A stock represents a share of ownership in a company. When you buy shares, you "
            "become a partial owner and may benefit if the company grows in value.",
            "Stock prices move based on supply and demand, which is influenced by company "
            "performance, economic conditions, and investor sentiment.",
            "Stocks are generally riskier than bonds but have historically offered higher "
            "long-term returns.",
        ],
    },
    "bonds": {
        "title": "Bonds Explained",
        "icon": "📜",
        "category": "Investing",
        "summary": "How lending money to governments or companies can generate income.",
        "content": [
            "A bond is essentially a loan you give to a government or company, which pays "
            "you back with interest over a set period.",
            "Bonds are generally considered lower-risk than stocks, making them a common "
            "choice for balancing a portfolio.",
            "Bond prices move inversely to interest rates: when rates rise, existing bond "
            "prices typically fall.",
        ],
    },
    "etfs": {
        "title": "ETFs & Mutual Funds",
        "icon": "🧺",
        "category": "Investing",
        "summary": "Pooling your money with other investors to diversify easily.",
        "content": [
            "An ETF (exchange-traded fund) or mutual fund pools money from many investors "
            "to buy a diversified basket of assets, such as stocks or bonds.",
            "ETFs trade on exchanges throughout the day like stocks, while mutual funds are "
            "priced once per day after markets close.",
            "Both are popular ways to diversify without having to pick individual stocks "
            "yourself.",
        ],
    },
    "investing-basics": {
        "title": "Investing Fundamentals",
        "icon": "🌱",
        "category": "Investing",
        "summary": "The basics of growing your money over time.",
        "content": [
            "Investing means putting money into assets like stocks, bonds, or funds with the "
            "expectation that they'll grow in value over time.",
            "Compound growth means your returns can earn their own returns, which is why "
            "starting early matters so much.",
            "Diversification, spreading money across many investments, helps reduce risk.",
        ],
    },
    "credit": {
        "title": "Credit & Debt",
        "icon": "💳",
        "category": "Personal Finance",
        "summary": "Understanding credit scores, interest, and responsible borrowing.",
        "content": [
            "A credit score reflects how reliably you've repaid borrowed money in the past.",
            "Paying at least the minimum on time, every time, is one of the biggest factors "
            "in maintaining good credit.",
            "High-interest debt, like credit cards, can grow quickly if only minimum payments "
            "are made, so paying more than the minimum when possible saves money long term.",
        ],
    },
    "retirement": {
        "title": "Retirement Planning",
        "icon": "🏖️",
        "category": "Personal Finance",
        "summary": "Why it's never too early to think about the future.",
        "content": [
            "Retirement accounts often come with tax advantages that help your savings grow "
            "faster than a regular savings account.",
            "Many employers offer matching contributions to retirement plans, essentially "
            "free money if you contribute enough to get the full match.",
            "The earlier you start, the less you typically need to contribute each month to "
            "reach the same goal, thanks to compound growth.",
        ],
    },
    "economy": {
        "title": "How the Economy Affects Your Money",
        "icon": "🌍",
        "category": "Economy",
        "summary": "Inflation, interest rates, and why they matter to you.",
        "content": [
            "Inflation is the rate at which prices rise over time, which reduces the "
            "purchasing power of your money if it just sits in cash.",
            "Central banks adjust interest rates to help control inflation and economic "
            "growth, which in turn affects loan, mortgage, and savings rates.",
            "Understanding these forces helps explain why the same amount of money can buy "
            "less in the future than it does today.",
        ],
    },
    "risk": {
        "title": "Risk & Reward",
        "icon": "⚖️",
        "category": "Trading & Markets",
        "summary": "Why higher potential returns usually come with higher risk.",
        "content": [
            "Risk and potential reward are closely linked: assets with higher expected "
            "returns typically carry a higher chance of losing value too.",
            "Your personal risk tolerance depends on factors like your time horizon, goals, "
            "and comfort with market ups and downs.",
            "Spreading investments across different asset types is one common way to manage "
            "overall risk.",
        ],
    },
}

# Group topics by category, in a fixed display order
CATEGORY_ORDER = ["Investing", "Personal Finance", "Trading & Markets", "Economy"]

# A little icon per category, shown next to the category header
CATEGORY_ICONS = {
    "Investing": "📈",
    "Personal Finance": "💰",
    "Trading & Markets": "📊",
    "Economy": "🌍",
}


def grouped_topics():
    groups = {cat: [] for cat in CATEGORY_ORDER}
    for slug, data in TOPICS.items():
        groups.setdefault(data["category"], []).append((slug, data))
    return groups


@app.route("/")
def index():
    return render_template(
        "index.html",
        groups=grouped_topics(),
        topics=TOPICS,
        category_icons=CATEGORY_ICONS,
    )


@app.route("/about")
def about():
    return render_template("about.html")


@app.route("/topic/<slug>")
def topic(slug):
    data = TOPICS.get(slug)
    if not data:
        abort(404)
    return render_template("topic.html", topic=data, slug=slug, topics=TOPICS)


if __name__ == "__main__":
    app.run(debug=True)
