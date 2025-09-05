import express from "express"
import http from "http"
import { WebSocketServer } from "ws"
import { Player } from "./player.js"
import { Game, generateCode } from "./game.js"

const app = express()
const server = http.createServer(app)
const webSocketServer = new WebSocketServer({ server, path: "/ws" })

// make all files within the client directory accessible
app.use(express.static('client'))
app.use(express.static('common'))

const games = new Map()

// handle the websocket
webSocketServer.addListener("connection", (websocket) => {
    let player;

    websocket.addEventListener("message", (message) => {
        const messageData = JSON.parse(message.data)
        const action = messageData.action

        if (action === "join_game") {
            const code = messageData.room_code
            const name = messageData.name

            if (name.length === 0) {
                websocket.send(JSON.stringify(
                    {
                        action: "join_game_error",
                        message: "The provided username is too short."
                    }
                ))
                return
            }

            if (name.length > 16) {
                websocket.send(JSON.stringify(
                    {
                        action: "join_game_error",
                        message: "The provided username is too long."
                    }
                ))
                return
            }
            
            if (!games.has(code)) {
                websocket.send(JSON.stringify(
                    {
                        action: "join_game_error",
                        message: "The game with the provided code does not exist."
                    }
                ))
                return
            }

            const game = games.get(code)
            if (game.ongoing) {
                websocket.send(JSON.stringify(
                    {
                        action: "join_game_error",
                        message: "The game with the provided code has already started."
                    }
                ))
                return
            }
            
            player = new Player(websocket, name, false)
            game.addPlayer(player)

        } else if (action === "create_game") {
            const code = generateCode()
            const name = messageData.name

            if (name.length === 0) {
                websocket.send(JSON.stringify(
                    {
                        action: "join_game_error",
                        message: "The provided username is too short."
                    }
                ))
                return
            }

            if (name.length > 16) {
                websocket.send(JSON.stringify(
                    {
                        action: "join_game_error",
                        message: "The provided username is too long."
                    }
                ))
                return
            }

            const game = new Game(code)
            games.set(code, game)

            player = new Player(websocket, name, true)
            
            game.addPlayer(player)

            websocket.send(JSON.stringify({
                action: "become_host"
            }))
        } else if (action === "start_game") {
            const game = player?.game

            if (game.players.length < 3) {
                websocket.send(JSON.stringify({
                    action: "waiting_screen_error",
                    message: "Three or more people required to start the game."
                }))
                return
            }
            
            if (player.isHost && game) {
                game.startGame()
            }
        } else if (action === "leave_game") {
            const game = player?.game
            if (game) {
                game.removePlayer(player)
                player = null
            }
        }
    })

    websocket.addEventListener("close", () => {
        if (player == undefined) {
            return
        }
        const game = player.game
        if (game == undefined) {
            return
        }
        game.removePlayer(player)
    })
})

server.listen(3000, () => {
    console.log(`Server started.`)
})
