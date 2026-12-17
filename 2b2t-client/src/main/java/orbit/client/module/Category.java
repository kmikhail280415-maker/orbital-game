package orbit.client.module;

public enum Category {
    COMBAT("Бой"), MOVEMENT("Движение"), RENDER("Визуал"), PLAYER("Игрок"), MISC("Разное");

    public final String title;
    Category(String title) { this.title = title; }
}
