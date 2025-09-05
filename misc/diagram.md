```mermaid
sequenceDiagram
    Client->>+Server: "create_game"
    Server-->>+Client: "join_game"
    Server-->>+Client: "become_host"
    Server-->>+Client: "player_list_update"
```