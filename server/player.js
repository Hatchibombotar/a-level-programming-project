export class Player {
    // name: string
    // ws: Websocket
    // hand: Card[]
    // game: null or Game
    // isHost: boolean
    constructor(ws, name, isHost) {
        this.name = name
        this.ws = ws
        this.isHost = isHost
        this.hand = []
    }

    getData() {
        const data = {
            name: this.name,
            isHost: this.isHost,
            handSize: this.hand.length
        }
        if (this.game != null) {
            data.myTurn = this.game.currentPlayer == this
        }

        return data
    }
}