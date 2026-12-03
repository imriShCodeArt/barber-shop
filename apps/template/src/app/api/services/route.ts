import { businessProfile } from "@/config/business";
import { getShopRepositories } from "@/lib/repositories";

export async function GET() {
  const services = await getShopRepositories().services.listByBusiness(businessProfile.id);
  return Response.json(services);
}
