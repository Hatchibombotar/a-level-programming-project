import { Card, RANKS, SUIT_SYMBOLS, sortCardsByRank } from "/card.js"

const websocket = new WebSocket(`http://${window.location.host}/ws`)

const joinGameScreen = document.querySelector("#joinGameScreen")
const waitingScreen = document.querySelector("#waitingScreen")
const playScreen = document.querySelector("#playScreen")
const endScreen = document.querySelector("#endScreen")

// joinGameScreen elements
const createRoomButton = document.querySelector("button#createRoom")
const nameEntryForJoin = document.querySelector("#nameEntryForJoin")
const nameEntryForCreate = document.querySelector("#nameEntryForCreate")
const gameCodeEntry = document.querySelector("#gameCodeEntry")
const joinGameErrorText = document.querySelector("#joinGameErrorText")

// waitingScreen elements
const roomCodeText = document.querySelector("#roomCodeText")
const playerList = document.querySelector("#playerList")
const startGameButton = document.querySelector("#startGame")
const waitingScreenExit = document.querySelector("#waitingScreenExit")
const waitingScreenErrorText = document.querySelector("#waitingScreenErrorText")

// playScreen elements
const selectedCardsContainer = document.querySelector("#selectedCards")
const handCardsContainer = document.querySelector("#handCards")
const endTurnButton = document.querySelector("#endTurn")
const accuseCheaterButton = document.querySelector("#cheat")
const playerTurnText = document.querySelector("#playerTurnText")
const inGamePlayerList = document.querySelector("#inGamePlayerList")
const justPlacedText = document.querySelector("#justPlacedText")
const placeNextText = document.querySelector("#placeNextText")
const inGameStatusText = document.querySelector("#inGameStatusText")
const tableCardsPreview = document.querySelector("#tableCardsPreview")
const justPlacedCardPreview = document.querySelector("#justPlacedCardPreview")
const playScreenExit = document.querySelector("#playScreenExit")

// endScreen
const gameOverText = document.querySelector("#gameOverText")
const playAgainButton = document.querySelector("#playAgain")
const endScreenExit = document.querySelector("#endScreenExit")

let handCards = []
let selectedCards = []

websocket.addEventListener("open", () => {
    console.log("Opened web socket connection.")
})

websocket.addEventListener("message", (message) => {
    const messageData = JSON.parse(message.data)
    const action = messageData.action

    console.log(action, messageData)

    if (action == "join_game") {
        joinGameScreen.classList.add("hidden")
        waitingScreen.classList.remove("hidden")
        roomCodeText.innerText = messageData.room_code
        startGameButton.classList.add("hidden")
        
        tableCardsPreview.innerHTML = ""
        justPlacedCardPreview.innerHTML = ""
    } else if (action == "join_game_error") {
        joinGameErrorText.classList.remove("hidden")
        joinGameErrorText.innerHTML = messageData.message
    } else if (action == "waiting_screen_error") {
        waitingScreenErrorText.classList.remove("hidden")
        waitingScreenErrorText.innerHTML = messageData.message
    } else if (action == "player_list_update") {
        // waiting screen list
        playerList.innerHTML = ""
        for (const player of messageData.players) {
            const element = document.createElement("li")
            let text = player.name
            if (player.isMe) {
                text = text + " (You)"
            }
            if (player.isHost) {
                text = text + " - Host"
            }
            element.innerText = text
            playerList.appendChild(element)
        }

        // in game list
        inGamePlayerList.innerHTML = ""
        for (const player of messageData.players) {
            const element = document.createElement("li")
            let text = player.name
            if (player.isMe) {
                text = text + " (You)"
            }
            if (player.myTurn) {
                element.classList.add("myTurn")
            }
            element.innerText = text

            const cardIndicator = document.createElement("div")
            cardIndicator.classList.add("cardCount")
            cardIndicator.innerHTML = player.handSize

            element.appendChild(cardIndicator)

            inGamePlayerList.appendChild(element)
        }
    } else if (action == "become_host") {
        startGameButton.classList.remove("hidden")
    } else if (action == "start_game") {
        waitingScreen.classList.add("hidden")
        playScreen.classList.remove("hidden")
        inGameStatusText.innerHTML = ""
    } else if (action == "update_cards") {
        handCards = []
        selectedCards = []
        for (const { rank, suit } of messageData.cards) {
            handCards.push(
                new Card(rank, suit)
            )
        }

        updateCards()
    } else if (action == "start_turn") {
        if (messageData.previous_rank !== null) {
            justPlacedText.innerText = "Just Played: " + RANKS[messageData.previous_rank]
        } else {
            justPlacedText.innerText = ""
        }
        placeNextText.innerText = "Next Card: " + RANKS[messageData.current_rank]

        if (messageData.your_turn) {
            endTurnButton.disabled = false
            handCardsContainer.classList.remove("disabled")
            playerTurnText.innerText = "Your Turn"
        } else {
            endTurnButton.disabled = true
            handCardsContainer.classList.add("disabled")
            playerTurnText.innerText = ""
        }

        if (messageData.can_accuse_cheater) {
            accuseCheaterButton.disabled = false
        } else {
            accuseCheaterButton.disabled = true
        }
    } else if (action == "info_text_update") {
        inGameStatusText.innerHTML = messageData.message
    } else if (action == "place_cards") {
        tableCardsPreview.innerHTML = ""
        justPlacedCardPreview.innerHTML = ""
        for (let i = 0; i < messageData.cards_on_table; i++) {
            const card = document.createElement("div")
            card.classList.add("placedCard")
            tableCardsPreview.appendChild(card)
        }
        for (let i = 0; i < messageData.cards_just_placed; i++) {
            const card = document.createElement("div")
            card.classList.add("placedCard")
            justPlacedCardPreview.appendChild(card)
        }
    } else if (action == "end_game") {
        endScreen.classList.remove("hidden")
        playScreen.classList.add("hidden")

        gameOverText.innerText = messageData.game_over_text

        if (messageData.can_play_again) {
            playAgainButton.classList.remove("hidden")
        } else {
            playAgainButton.classList.add("hidden")
        }
    } else if (action == "leave_game") {
        joinGameScreen.classList.remove("hidden")
        waitingScreen.classList.add("hidden")
        playScreen.classList.add("hidden")
        endScreen.classList.add("hidden")
    } else {
        console.error("unexpected event name:", action)
    }
})

document.querySelector("button#joinRoom").addEventListener("click", () => {
    websocket.send(JSON.stringify(
        {
            name: nameEntryForJoin.value.trim(),
            action: "join_game",
            room_code: gameCodeEntry.value.trim()
        }
    ))
    joinGameErrorText.classList.add("hidden")
})

createRoomButton.addEventListener("click", () => {
    websocket.send(JSON.stringify(
        {
            action: "create_game",
            name: nameEntryForCreate.value.trim()
        }
    ))
    joinGameErrorText.classList.add("hidden")
})

startGame.addEventListener("click", () => {
    websocket.send(JSON.stringify(
        {
            action: "start_game"
        }
    ))
    waitingScreenErrorText.classList.add("hidden")
})

function updateCards() {
    handCardsContainer.innerHTML = ""
    selectedCardsContainer.innerHTML = ""

    for (const cardIndex in handCards) {
        const card = handCards[cardIndex]
        const cardElement = createCardElement(card)
        cardElement.addEventListener("click", () => {
            if (selectedCards.length >= 4) {
                return
            }
            handCards.splice(cardIndex, 1)
            selectedCards.push(card)
            updateCards()
        })
        handCardsContainer.appendChild(cardElement)
    }

    for (const cardIndex in selectedCards) {
        const card = selectedCards[cardIndex]
        const cardElement = createCardElement(card)
        cardElement.addEventListener("click", () => {
            selectedCards.splice(cardIndex, 1)
            handCards.push(card)
            handCards = sortCardsByRank(handCards)
            updateCards()
        })
        selectedCardsContainer.appendChild(cardElement)
    }
}

function createCardElement(card) {
    const cardElement = document.createElement("div")
    cardElement.classList.add("card")

    if (card.suit == 0 || card.suit == 1) {
        cardElement.classList.add("redCard")
    }

    const cardElementText = document.createElement("p")
    cardElementText.classList.add("rankIcon")
    cardElementText.innerText = RANKS[card.rank]

    const suitIconTop = document.createElement("p")
    suitIconTop.classList.add("suitIcon")
    suitIconTop.classList.add("top")
    suitIconTop.innerText = SUIT_SYMBOLS[card.suit]

    const suitIconBottom = document.createElement("p")
    suitIconBottom.classList.add("suitIcon")
    suitIconBottom.classList.add("bottom")
    suitIconBottom.innerText = SUIT_SYMBOLS[card.suit]

    cardElement.appendChild(suitIconTop)
    cardElement.appendChild(suitIconBottom)
    cardElement.appendChild(cardElementText)

    return cardElement
}

endTurnButton.addEventListener("click", () => {
    if (selectedCards.length == 0) {
        inGameStatusText.innerHTML = "You have to place a card to end your turn."
        return
    }
    inGameStatusText.innerHTML = ""
    websocket.send(JSON.stringify(
        {
            action: "place_cards",
            cards: selectedCards.map(card => card.getData())
        }
    ))
})

accuseCheaterButton.addEventListener("click", () => {
    websocket.send(JSON.stringify(
        {
            action: "accuse_cheater",
        }
    ))
})

waitingScreenExit.addEventListener("click", () => {
    websocket.send(JSON.stringify(
        {
            action: "leave_game",
        }
    ))
})
playScreenExit.addEventListener("click", () => {
    websocket.send(JSON.stringify(
        {
            action: "leave_game",
        }
    ))
})
endScreenExit.addEventListener("click", () => {
    websocket.send(JSON.stringify(
        {
            action: "leave_game",
        }
    ))
})

playAgainButton.addEventListener("click", () => {
    websocket.send(JSON.stringify({
        action: "play_again"
    }))
})