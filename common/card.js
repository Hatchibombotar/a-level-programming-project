export const SUITS = ["hearts", "diamonds", "spades", "clubs"]
export const SUIT_SYMBOLS = ["♥", "♦", "♠", "♣"]
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]

export class Card {
    constructor(rank, suit) {
        this.rank = rank
        this.suit = suit
    }

    getData() {
        return {
            rank: this.rank,
            suit: this.suit
        }
    }
}

export function generateDeck() {
    const deck = []
    for (let suit = 0; suit < 4; suit++) {
        for (let rank = 0; rank < 13; rank++) {
            const card = new Card(rank, suit)
            deck.push(card)
        }
    }
    return deck
}

export function shuffleCards(deck) {
    for (let i = deck.length - 1; i >= 1; i--) {
        const j = Math.floor(Math.random() * i)
        const temp = deck[i]
        deck[i] = deck[j]
        deck[j] = temp
    }
    return deck
}

export function sortCardsByRank(deck) {
    return deck.sort((card1, card2) => card1.rank - card2.rank)
}