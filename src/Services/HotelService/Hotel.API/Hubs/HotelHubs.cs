using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Hotel.API.Hubs
{
    [Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]
    public class HotelHubs : Hub
    {
        public const string StaffGroup = "Staff";
        public static string UserGroup(Guid userId) => $"User:{userId:D}";

        public override async Task OnConnectedAsync()
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, StaffGroup);
            string? sub = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? Context.User?.FindFirstValue("sub");
            if (Guid.TryParse(sub, out Guid userId))
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, UserGroup(userId));
            }
            await base.OnConnectedAsync();
        }
    }
}
