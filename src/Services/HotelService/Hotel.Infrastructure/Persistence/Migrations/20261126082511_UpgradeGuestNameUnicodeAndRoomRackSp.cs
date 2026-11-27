using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hotel.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class UpgradeGuestNameUnicodeAndRoomRackSp : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "GuestName",
                table: "Bookings",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "varchar(100)",
                oldUnicode: false,
                oldMaxLength: 100);

            migrationBuilder.Sql("""
                CREATE OR ALTER PROCEDURE dbo.sp_GetRoomRack
                    @Floor INT = NULL,
                    @Status INT = NULL
                AS
                BEGIN
                    SET NOCOUNT ON;

                    SELECT
                        r.Id AS RoomId,
                        r.RoomNumber,
                        r.[floor] AS Floor,
                        r.BasePricePerNight,
                        r.Status AS RoomStatus,
                        rt.Id AS RoomTypeId,
                        rt.Name AS RoomTypeName,
                        rt.Code AS RoomTypeCode,
                        rt.MaxOccupancy,
                        b.Id AS CurrentBookingId,
                        b.BookingCode AS CurrentBookingCode,
                        b.GuestName AS CurrentGuestName,
                        b.CheckInDate,
                        b.CheckOutDate,
                        ISNULL(b.PosCharges, 0) AS CurrentPosCharges,
                        ISNULL(b.TotalAmount, 0) AS CurrentTotalAmount
                    FROM dbo.Rooms r
                    INNER JOIN dbo.RoomTypes rt ON r.RoomTypeId = rt.Id
                    OUTER APPLY (
                        SELECT TOP 1
                            bk.Id,
                            bk.BookingCode,
                            bk.GuestName,
                            bk.CheckInDate,
                            bk.CheckOutDate,
                            bk.PosCharges,
                            bk.TotalAmount
                        FROM dbo.Bookings bk
                        WHERE bk.RoomId = r.Id
                          AND bk.IsDeleted = 0
                          AND bk.Status = 3
                        ORDER BY bk.CheckInDate DESC
                    ) b
                    WHERE r.IsDeleted = 0
                      AND (@Floor IS NULL OR r.[floor] = @Floor)
                      AND (@Status IS NULL OR r.Status = @Status)
                    ORDER BY r.[floor] ASC, r.RoomNumber ASC;
                END
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "GuestName",
                table: "Bookings",
                type: "varchar(100)",
                unicode: false,
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(100)",
                oldMaxLength: 100);
        }
    }
}
