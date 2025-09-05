import { Card, generateDeck, shuffleCards, sortCardsByRank } from "../common/card.js"

export class Game {
    constructor(gameCode) {
        this.code = gameCode
        this.players = []
        this.ongoing = false
    }

    addPlayer(player) {
        this.players.push(player)
        player.game = this
        player.ws.send(JSON.stringify({
            action: "join_game",
            room_code: this.code
        }))

        this.updatePlayerList()
    }

    removePlayer(playerToRemove) {
        playerToRemove.game = null
        playerToRemove?.ws.send(JSON.stringify({
            action: "leave_game"
        }))

        const remainingPlayers = []
        for (const player of this.players) {
            if (player === playerToRemove) {
                continue
            } else {
                remainingPlayers.push(player)
            }
        }

        this.players = remainingPlayers

        if (this.players.length === 0) {
            return
        }

        if (playerToRemove.isHost) {
            this.players[0].ws.send(JSON.stringify({
                action: "become_host"
            }))
            this.players[0].isHost = true
        }

        this.updatePlayerList()
    }

    updatePlayerList() {
        for (const player of this.players) {
            const playerList = []
            for (const player2 of this.players) {
                playerList.push({
                    ...player2.getData(),
                    isMe: player === player2
                })
            }
            player.ws.send(JSON.stringify({
                action: "player_list_update",
                players: playerList
            }))
        }
    }

    startGame() {
        this.ongoing = true
        let deck = generateDeck()
        deck = shuffleCards(deck)

        for (const player of this.players) {
            player.hand = []
        }

        while (deck.length > 0) {
            for (const player of this.players) {
                const card = deck.pop()
                if (card != undefined) {
                    player.hand.push(card)
                }
            }
        }

        for (const player of this.players) {
            player.hand = sortCardsByRank(player.hand)
            player.ws.send(JSON.stringify({
                action: "start_game",
            }))
            player.ws.send(JSON.stringify({
                action: "update_cards",
                cards: player.hand.map(card => card.getData())
            }))
        }

        this.gameLoop()
    }

    async gameLoop() {
        let previousRank = null
        let currentRank = 0

        let tableCards = []
        let justPlacedCards = []

        let playerIndex = 0
        let previousPlayer = null

        while (true) {
            if (playerIndex >= this.players.length) {
                playerIndex = 0
            }

            const currentPlayer = this.players[playerIndex]

            this.currentPlayer = currentPlayer
            this.updatePlayerList()

            for (const otherPlayer of this.players) {
                otherPlayer.ws.send(JSON.stringify({
                    action: "start_turn",
                    previous_rank: previousRank,
                    current_rank: currentRank,
                    can_accuse_cheater: previousPlayer != null && previousPlayer != otherPlayer,
                    your_turn: otherPlayer == currentPlayer,
                }))
            }

            let messageData;
            let messageSource;
            let messageAction = ""

            // list of arrays containing three elements: a websocket, an event type, and an event listener to be removed e.g. [[websocket, eventType, listener]]
            const listenersToRemove = []

            // wait for either:
            // - place_cards action from current player
            // - accuse_cheater action from any player
            // - leave_game action or websocket close event from any player
            await new Promise((resolve) => {
                const currentPlayerListener = (message) => {
                    const possibleMessageData = JSON.parse(message.data)
                    const action = possibleMessageData.action
                    if (action == "place_cards") {
                        currentPlayer.ws.removeEventListener("message", currentPlayerListener)
                        messageData = possibleMessageData
                        messageSource = currentPlayer
                        messageAction = "place_cards"
                        resolve()
                    }
                }
                currentPlayer.ws.addEventListener("message", currentPlayerListener)
                listenersToRemove.push([currentPlayer.ws, "message", currentPlayerListener])

                for (const player of this.players) {
                    const inGameActionListener = (message) => {
                        const possibleMessageData = JSON.parse(message.data)
                        const action = possibleMessageData.action
                        if (action == "accuse_cheater") {
                            if (previousPlayer == null || previousPlayer == player) {
                                return
                            }
                            messageData = possibleMessageData
                            messageSource = player
                            messageAction = "accuse_cheater"
                            resolve()
                        } else if (action == "leave_game") {
                            messageData = possibleMessageData
                            messageSource = player
                            messageAction = "leave_game"
                            resolve()
                        }
                    }
                    player.ws.addEventListener("message", inGameActionListener)
                    listenersToRemove.push([player.ws, "message", inGameActionListener])

                    const websocketCloseListener = () => {
                        messageSource = player
                        messageAction = "leave_game"
                        resolve()
                    }
                    player.ws.addEventListener("close", websocketCloseListener)
                    listenersToRemove.push([player.ws, "close", websocketCloseListener])
                }
            })

            for (const [websocket, eventType, listener] of listenersToRemove) {
                websocket.removeEventListener(eventType, listener)
            }

            if (messageAction == "place_cards") {
                const cards = []
                // remove cards from player hand
                for (const cardData of messageData.cards) {
                    cards.push(new Card(cardData.rank, cardData.suit))
                    for (const cardIndex in currentPlayer.hand) {
                        const cardInHand = currentPlayer.hand[cardIndex]

                        if (cardInHand.rank == cardData.rank && cardInHand.suit == cardData.suit) {
                            currentPlayer.hand.splice(cardIndex, 1)
                            break
                        }
                    }
                }
                tableCards.push(...justPlacedCards)
                justPlacedCards = cards
                currentPlayer.ws.send(JSON.stringify({
                    action: "update_cards",
                    cards: currentPlayer.hand.map(card => card.getData())
                }))

                // checks if the previous player has now won
                if (previousPlayer != null && previousPlayer.hand.length == 0) {
                    this.endGame(previousPlayer.name + " won the game.")
                    return
                }

                previousPlayer = currentPlayer
                previousRank = currentRank

                currentRank += 1
                if (currentRank > 12) {
                    currentRank = 0
                }

                playerIndex += 1

                for (const otherPlayer of this.players) {
                    otherPlayer.ws.send(JSON.stringify({
                        action: "place_cards",
                        cards_on_table: tableCards.length,
                        cards_just_placed: justPlacedCards.length
                    }))
                }


                for (const otherPlayer of this.players) {
                    otherPlayer.ws.send(JSON.stringify({
                        action: "info_text_update",
                        message: ""
                    }))
                }

            } else if (messageAction == "accuse_cheater") {
                let allCardsValid = true
                for (const card of justPlacedCards) {
                    if (card.rank != previousRank) {
                        allCardsValid = false
                    }
                }

                let playerToPickup = null
                if (allCardsValid) {
                    playerToPickup = messageSource
                    for (const somePlayer of this.players) {
                        somePlayer.ws.send(JSON.stringify({
                            action: "info_text_update",
                            message: messageSource.name + " wrongly accused " + previousPlayer.name + " of being a cheater."
                        }))
                    }
                } else {
                    playerToPickup = previousPlayer
                    for (const somePlayer of this.players) {
                        somePlayer.ws.send(JSON.stringify({
                            action: "info_text_update",
                            message: previousPlayer.name + " was a cheater!"
                        }))
                    }
                }
                playerToPickup.hand.push(...tableCards, ...justPlacedCards)
                playerToPickup.hand = sortCardsByRank(playerToPickup.hand)
                playerToPickup.ws.send(JSON.stringify({
                    action: "update_cards",
                    cards: playerToPickup.hand.map(card => card.getData())
                }))

                for (const player of this.players) {
                    player.ws.send(JSON.stringify({
                        action: "place_cards",
                        cards_on_table: 0,
                        cards_just_placed: 0
                    }))
                }
                
                if (previousPlayer.hand.length == 0) {
                    this.endGame(previousPlayer.name + " won the game.")
                    return
                }

                tableCards = []
                justPlacedCards = []
                previousPlayer = null
                previousRank = null
            } else if (messageAction == "leave_game") {
                if (this.players.length < 3) {
                    this.endGame("Not enough players to continue.")
                    return
                }
                tableCards.push(...messageSource.hand)
                
                if (messageSource == previousPlayer) {
                    previousPlayer = null
                } else {
                    const currentPlayerIndex = this.players.indexOf(currentPlayer)
                    if (currentPlayerIndex != -1) {
                        playerIndex = currentPlayerIndex
                    }
                }

                for (const player of this.players) {
                    player.ws.send(JSON.stringify({
                        action: "place_cards",
                        cards_on_table: tableCards.length,
                        cards_just_placed: justPlacedCards.length
                    }))
                }
        
                for (const player of this.players) {
                    player.ws.send(JSON.stringify({
                        action: "info_text_update",
                        message: messageSource.name + " left the game."
                    }))
                }
            }
        }
    }

    endGame(gameOverText) {
        this.ongoing = false

        for (const player of this.players) {
            player.ws.send(JSON.stringify({
                action: "end_game",
                game_over_text: gameOverText,
                can_play_again: player.isHost
            }))

            if (player.isHost) {
                const playAgainListener = (message) => {
                    const possibleMessageData = JSON.parse(message.data)
                    const action = possibleMessageData.action

                    if (action == "play_again") {
                        for (const player of this.players) {
                            this.removePlayer(player)
                        }
                        this.addPlayer(player)
                        player.ws.send(JSON.stringify({
                            action: "become_host"
                        }))
                        player.ws.removeEventListener("message", playAgainListener)
                    }
                }
                player.ws.addEventListener("message", playAgainListener)
            }
        }
    }
}

export function generateCode() {
    let code = ""
    for (let i = 0; i < 6; i++) {
        code += String.fromCharCode("a".charCodeAt(0) + Math.floor(Math.random() * 26))
    }
    return code
}